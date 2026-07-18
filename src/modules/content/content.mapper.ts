import type { Prisma } from "../../generated/prisma/client.ts";
import { contentBlocksSchema, referenceLinkSchema } from "./content.schemas.ts";

export const publishedQuestionInclude = {
  certification: true,
  topic: true,
  publishedRevision: {
    include: {
      options: {
        orderBy: { position: "asc" },
      },
    },
  },
} satisfies Prisma.QuestionInclude;

export type PublishedQuestionRecord = Prisma.QuestionGetPayload<{
  include: typeof publishedQuestionInclude;
}>;

export function toPublicQuestion(question: PublishedQuestionRecord) {
  const revision = question.publishedRevision;
  if (!revision) {
    throw new Error(`Question ${question.id} has no published revision`);
  }

  return {
    id: question.id,
    slug: question.slug,
    version: revision.version,
    contentHash: revision.contentHash,
    certification: {
      id: question.certification.id,
      slug: question.certification.slug,
      examCode: question.certification.examCode,
      title: question.certification.title,
      javaVersion: question.certification.javaVersion,
    },
    topic: {
      id: question.topic.id,
      slug: question.topic.slug,
      title: question.topic.title,
      objectiveCode: question.topic.objectiveCode,
    },
    kind: revision.kind === "SINGLE_CHOICE" ? "singleChoice" : "multipleChoice",
    difficulty: revision.difficulty,
    tags: revision.tags,
    stem: contentBlocksSchema.parse(revision.stem),
    options: revision.options.map((option) => ({
      id: option.id,
      key: option.key,
      position: option.position,
      content: contentBlocksSchema.parse(option.content),
      isCorrect: option.isCorrect,
      rationale: option.rationale ? contentBlocksSchema.parse(option.rationale) : null,
    })),
    explanation: contentBlocksSchema.parse(revision.explanation),
    referenceLinks: revision.referenceLinks
      ? referenceLinkSchema.array().parse(revision.referenceLinks)
      : [],
    publishedAt: revision.publishedAt?.toISOString() ?? null,
    updatedAt: revision.updatedAt.toISOString(),
  };
}

export type PublicQuestion = ReturnType<typeof toPublicQuestion>;
