import { stableInitialRevisionId, stableQuestionId } from "./ids.ts";
import type { SeedQuestion } from "./types.ts";

export function validateSeedBank(questions: SeedQuestion[]): void {
  if (questions.length < 100) {
    throw new Error(
      `The Java 21 seed bank requires at least 100 questions; found ${questions.length}`,
    );
  }

  const sequences = new Set<number>();
  const ids = new Set<string>();
  const revisionIds = new Set<string>();
  const slugs = new Set<string>();
  for (const question of questions) {
    if (!Number.isSafeInteger(question.sequence) || question.sequence < 1) {
      throw new Error(`Invalid permanent sequence for ${question.slug}: ${question.sequence}`);
    }
    if (!Number.isSafeInteger(question.version) || question.version < 1) {
      throw new Error(`Invalid content version for ${question.slug}: ${question.version}`);
    }
    if (sequences.has(question.sequence)) {
      throw new Error(`Duplicate permanent question sequence: ${question.sequence}`);
    }
    if (question.id !== stableQuestionId(question.sequence)) {
      throw new Error(`${question.slug} has an ID that does not match its permanent sequence`);
    }
    if (question.initialRevisionId !== stableInitialRevisionId(question.sequence)) {
      throw new Error(`${question.slug} has a revision ID that does not match its sequence`);
    }
    if (ids.has(question.id)) throw new Error(`Duplicate question ID: ${question.id}`);
    if (revisionIds.has(question.initialRevisionId)) {
      throw new Error(`Duplicate initial revision ID: ${question.initialRevisionId}`);
    }
    if (slugs.has(question.slug)) throw new Error(`Duplicate question slug: ${question.slug}`);
    if (question.content.options.some((option) => option.rationale === undefined)) {
      throw new Error(`Every option in ${question.slug} must explain its misconception`);
    }
    sequences.add(question.sequence);
    ids.add(question.id);
    revisionIds.add(question.initialRevisionId);
    slugs.add(question.slug);
  }
}
