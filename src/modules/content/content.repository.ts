import type { Prisma } from "../../generated/prisma/client.ts";
import { prisma } from "../../infrastructure/database/prisma.ts";
import { ApiError } from "../../shared/errors/api-error.ts";
import { contentHash } from "./content.hash.ts";
import { publishedQuestionInclude, toPublicQuestion } from "./content.mapper.ts";
import type {
  CreateQuestionInput,
  QuestionContentInput,
  ReplaceQuestionDraftInput,
} from "./content.schemas.ts";

const adminQuestionInclude = {
  certification: true,
  topic: true,
  revisions: {
    orderBy: { version: "desc" },
    include: {
      options: { orderBy: { position: "asc" } },
    },
  },
} satisfies Prisma.QuestionInclude;

function revisionCreateData(
  content: QuestionContentInput,
  version: number,
  optionIdAtPosition?: (position: number) => string,
) {
  return {
    version,
    kind: content.kind,
    difficulty: content.difficulty,
    tags: content.tags,
    stem: content.stem as Prisma.InputJsonValue,
    explanation: content.explanation as Prisma.InputJsonValue,
    referenceLinks: content.referenceLinks as Prisma.InputJsonValue,
    options: {
      create: content.options.map((option, index) => ({
        ...(optionIdAtPosition ? { id: optionIdAtPosition(index) } : {}),
        key: option.key,
        position: index,
        content: option.content,
        ...(option.rationale
          ? { rationale: option.rationale }
          : {}),
        isCorrect: option.isCorrect,
      })),
    },
  };
}

export class ContentRepository {
  async latestCursor(): Promise<bigint> {
    const result = await prisma.contentChange.aggregate({ _max: { cursor: true } });
    return result._max.cursor ?? 0n;
  }

  async listActiveCertifications() {
    return prisma.certification.findMany({
      where: { isActive: true },
      orderBy: { title: "asc" },
      include: { topics: { orderBy: { sortOrder: "asc" } } },
    });
  }

  async findCertificationSnapshot(slug: string) {
    return prisma.certification.findUnique({
      where: { slug },
      include: {
        topics: { orderBy: { sortOrder: "asc" } },
        questions: {
          where: { status: "ACTIVE" },
          orderBy: { slug: "asc" },
          include: publishedQuestionInclude,
        },
      },
    });
  }

  async listChanges(after: bigint, limit: number) {
    return prisma.contentChange.findMany({
      where: { cursor: { gt: after } },
      orderBy: { cursor: "asc" },
      take: limit + 1,
    });
  }

  async createQuestion(input: CreateQuestionInput) {
    const topic = await prisma.topic.findFirst({
      where: {
        id: input.topicId,
        certificationId: input.certificationId,
      },
      select: { id: true },
    });
    if (!topic) {
      throw ApiError.badRequest(
        "The topic must belong to the selected certification",
      );
    }

    return prisma.question.create({
      data: {
        certificationId: input.certificationId,
        topicId: input.topicId,
        slug: input.slug,
        revisions: { create: revisionCreateData(input.content, 1) },
      },
      include: adminQuestionInclude,
    });
  }

  async replaceDraft(
    questionId: string,
    input: ReplaceQuestionDraftInput,
    optionIdAtPosition?: (position: number) => string,
  ) {
    return prisma.$transaction(async (transaction) => {
      const question = await transaction.question.findUnique({
        where: { id: questionId },
        include: adminQuestionInclude,
      });

      if (!question) {
        throw ApiError.notFound("Question not found");
      }
      if (question.status === "ARCHIVED") {
        throw ApiError.conflict("An archived question cannot be edited; create a replacement question instead");
      }
      if (input.topicId) {
        const topic = await transaction.topic.findFirst({
          where: {
            id: input.topicId,
            certificationId: question.certificationId,
          },
          select: { id: true },
        });
        if (!topic) {
          throw ApiError.badRequest(
            "The topic must belong to the question's certification",
          );
        }
      }

      const draft = question.revisions.find((revision) => revision.status === "DRAFT");
      const expectedVersion = draft?.version ?? question.currentVersion;
      if (input.expectedVersion !== expectedVersion) {
        throw ApiError.conflict("The question was changed by another editor", {
          expectedVersion: input.expectedVersion,
          currentVersion: expectedVersion,
        });
      }

      await transaction.question.update({
        where: { id: questionId },
        data: {
          ...(input.topicId ? { topicId: input.topicId } : {}),
          ...(input.slug ? { slug: input.slug } : {}),
        },
      });

      if (draft) {
        await transaction.questionOption.deleteMany({ where: { revisionId: draft.id } });
        await transaction.questionRevision.update({
          where: { id: draft.id },
          data: {
            kind: input.content.kind,
            difficulty: input.content.difficulty,
            tags: input.content.tags,
            stem: input.content.stem,
            explanation: input.content.explanation,
            referenceLinks: input.content.referenceLinks,
            options: revisionCreateData(
              input.content,
              draft.version,
              optionIdAtPosition,
            ).options,
          },
        });
      } else {
        await transaction.questionRevision.create({
          data: {
            questionId,
            ...revisionCreateData(
              input.content,
              question.currentVersion + 1,
              optionIdAtPosition,
            ),
          },
        });
      }

      return transaction.question.findUniqueOrThrow({
        where: { id: questionId },
        include: adminQuestionInclude,
      });
    });
  }

  async publishQuestion(questionId: string) {
    return prisma.$transaction(async (transaction) => {
      const question = await transaction.question.findUnique({
        where: { id: questionId },
        include: adminQuestionInclude,
      });
      if (!question) {
        throw ApiError.notFound("Question not found");
      }

      const draft = question.revisions.find((revision) => revision.status === "DRAFT");
      if (!draft) {
        throw ApiError.conflict("Question has no draft revision to publish");
      }

      const hash = contentHash({
        questionId: question.id,
        slug: question.slug,
        certificationId: question.certificationId,
        topicId: question.topicId,
        version: draft.version,
        kind: draft.kind,
        difficulty: draft.difficulty,
        tags: draft.tags,
        stem: draft.stem,
        options: draft.options.map(({ key, position, content, rationale, isCorrect }) => ({
          key,
          position,
          content,
          rationale,
          isCorrect,
        })),
        explanation: draft.explanation,
        referenceLinks: draft.referenceLinks,
      });

      if (question.publishedRevisionId) {
        await transaction.questionRevision.update({
          where: { id: question.publishedRevisionId },
          data: { status: "SUPERSEDED" },
        });
      }

      const publishedAt = new Date();
      await transaction.questionRevision.update({
        where: { id: draft.id },
        data: { status: "PUBLISHED", contentHash: hash, publishedAt },
      });
      await transaction.question.update({
        where: { id: question.id },
        data: {
          status: "ACTIVE",
          currentVersion: draft.version,
          publishedRevisionId: draft.id,
          archivedAt: null,
        },
      });

      const published = await transaction.question.findUniqueOrThrow({
        where: { id: question.id },
        include: publishedQuestionInclude,
      });
      const payload = toPublicQuestion(published);
      const change = await transaction.contentChange.create({
        data: {
          entityType: "QUESTION",
          entityId: question.id,
          operation: "UPSERT",
          payload,
          contentHash: hash,
        },
      });

      return { payload, cursor: change.cursor };
    });
  }

  async archiveQuestion(questionId: string) {
    return prisma.$transaction(async (transaction) => {
      const question = await transaction.question.findUnique({ where: { id: questionId } });
      if (!question) {
        throw ApiError.notFound("Question not found");
      }
      if (question.status === "ARCHIVED") {
        const latest = await transaction.contentChange.findFirst({
          where: { entityType: "QUESTION", entityId: questionId, operation: "DELETE" },
          orderBy: { cursor: "desc" },
        });
        return { cursor: latest?.cursor ?? 0n, alreadyArchived: true };
      }

      await transaction.question.update({
        where: { id: questionId },
        data: { status: "ARCHIVED", archivedAt: new Date() },
      });
      const change = await transaction.contentChange.create({
        data: {
          entityType: "QUESTION",
          entityId: questionId,
          operation: "DELETE",
        },
      });
      return { cursor: change.cursor, alreadyArchived: false };
    });
  }
}
