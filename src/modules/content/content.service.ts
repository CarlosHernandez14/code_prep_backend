import { ApiError } from "../../shared/errors/api-error.ts";
import { toPublicQuestion } from "./content.mapper.ts";
import { ContentRepository } from "./content.repository.ts";
import type { CreateQuestionInput, ReplaceQuestionDraftInput } from "./content.schemas.ts";

export class ContentService {
  constructor(private readonly repository = new ContentRepository()) {}

  async manifest() {
    const [latestCursor, certifications] = await Promise.all([
      this.repository.latestCursor(),
      this.repository.listActiveCertifications(),
    ]);

    return {
      schemaVersion: 1,
      minAppVersion: "0.1.0",
      latestCursor: latestCursor.toString(),
      generatedAt: new Date().toISOString(),
      certifications: certifications.map((certification) => ({
        id: certification.id,
        slug: certification.slug,
        examCode: certification.examCode,
        title: certification.title,
        javaVersion: certification.javaVersion,
        updatedAt: certification.updatedAt.toISOString(),
      })),
    };
  }

  async bootstrap(certificationSlug: string) {
    // Capture the cursor first. If a publication lands between these reads, the
    // snapshot can be newer than the cursor and the client will safely replay
    // that upsert. The reverse ordering can pair an old snapshot with a newer
    // cursor and cause the client to skip content permanently.
    const latestCursor = await this.repository.latestCursor();
    const snapshot = await this.repository.findCertificationSnapshot(certificationSlug);
    if (!snapshot || !snapshot.isActive) {
      throw ApiError.notFound("Certification not found");
    }

    return {
      schemaVersion: 1,
      cursor: latestCursor.toString(),
      generatedAt: new Date().toISOString(),
      certification: {
        id: snapshot.id,
        slug: snapshot.slug,
        examCode: snapshot.examCode,
        title: snapshot.title,
        javaVersion: snapshot.javaVersion,
        description: snapshot.description,
      },
      topics: snapshot.topics.map((topic) => ({
        id: topic.id,
        slug: topic.slug,
        title: topic.title,
        objectiveCode: topic.objectiveCode,
        description: topic.description,
        sortOrder: topic.sortOrder,
        updatedAt: topic.updatedAt.toISOString(),
      })),
      questions: snapshot.questions.map(toPublicQuestion),
    };
  }

  async changes(cursor: string, limit: number) {
    const rows = await this.repository.listChanges(BigInt(cursor), limit);
    const hasMore = rows.length > limit;
    const page = hasMore ? rows.slice(0, limit) : rows;
    const nextCursor = page.at(-1)?.cursor ?? BigInt(cursor);

    return {
      schemaVersion: 1,
      changes: page.map((change) => ({
        cursor: change.cursor.toString(),
        entityType: change.entityType.toLowerCase(),
        entityId: change.entityId,
        operation: change.operation.toLowerCase(),
        payload: change.payload,
        contentHash: change.contentHash,
        createdAt: change.createdAt.toISOString(),
      })),
      nextCursor: nextCursor.toString(),
      hasMore,
    };
  }

  async createDraft(input: CreateQuestionInput) {
    const question = await this.repository.createQuestion(input);
    return {
      id: question.id,
      slug: question.slug,
      status: question.status.toLowerCase(),
      draftVersion: 1,
    };
  }

  async replaceDraft(questionId: string, input: ReplaceQuestionDraftInput) {
    const question = await this.repository.replaceDraft(questionId, input);
    return {
      id: question.id,
      slug: question.slug,
      status: question.status.toLowerCase(),
      draftVersion: question.revisions.find((revision) => revision.status === "DRAFT")?.version ?? null,
    };
  }

  async publish(questionId: string) {
    const result = await this.repository.publishQuestion(questionId);
    return { question: result.payload, cursor: result.cursor.toString() };
  }

  async archive(questionId: string) {
    const result = await this.repository.archiveQuestion(questionId);
    return { cursor: result.cursor.toString(), alreadyArchived: result.alreadyArchived };
  }
}
