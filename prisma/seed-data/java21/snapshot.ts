import { contentHash } from "../../../src/modules/content/content.hash.ts";
import { topics } from "./catalog.ts";
import { stableOptionId } from "./ids.ts";
import { certificationId, type SeedQuestion } from "./types.ts";

export const seedBankTimestamp = "2026-07-16T00:00:00.000Z";

export function seedQuestionHash(seed: SeedQuestion, version = seed.version): string {
  return contentHash({
    questionId: seed.id,
    slug: seed.slug,
    certificationId,
    topicId: seed.topicId,
    version,
    kind: seed.content.kind,
    difficulty: seed.content.difficulty,
    tags: seed.content.tags,
    stem: seed.content.stem,
    options: seed.content.options.map((option, position) => ({
      key: option.key,
      position,
      content: option.content,
      rationale: option.rationale,
      isCorrect: option.isCorrect,
    })),
    explanation: seed.content.explanation,
    referenceLinks: seed.content.referenceLinks,
  });
}

export function toBundledQuestion(seed: SeedQuestion) {
  const topic = topics.find((candidate) => candidate.key === seed.topic);
  if (!topic) throw new Error(`Missing topic metadata for ${seed.topic}`);

  return {
    id: seed.id,
    slug: seed.slug,
    version: seed.version,
    contentHash: seedQuestionHash(seed),
    certification: {
      id: certificationId,
      slug: "java-se-21",
      examCode: "1Z0-830",
      title: "Oracle Certified Professional: Java SE 21 Developer",
      javaVersion: 21,
    },
    topic: {
      id: topic.id,
      slug: topic.slug,
      title: topic.title,
      objectiveCode: topic.objectiveCode,
    },
    kind: seed.content.kind === "SINGLE_CHOICE" ? "singleChoice" : "multipleChoice",
    difficulty: seed.content.difficulty,
    tags: seed.content.tags,
    stem: seed.content.stem,
    options: seed.content.options.map((option, position) => ({
      id: stableOptionId(seed.sequence, position, seed.version),
      key: option.key,
      position,
      content: option.content,
      isCorrect: option.isCorrect,
      rationale: option.rationale ?? null,
    })),
    explanation: seed.content.explanation,
    referenceLinks: seed.content.referenceLinks,
    publishedAt: seedBankTimestamp,
    updatedAt: seedBankTimestamp,
  };
}

export function toBundledSeedDocument(questions: SeedQuestion[]) {
  return {
    schemaVersion: 1,
    certification: "java-se-21",
    generatedAt: seedBankTimestamp,
    questions: questions.map(toBundledQuestion),
  };
}
