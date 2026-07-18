import { describe, expect, it } from "vitest";

import { java21Questions, topics } from "../prisma/seed-data/java21/index.ts";
import { stableOptionId } from "../prisma/seed-data/java21/ids.ts";
import { toBundledQuestion } from "../prisma/seed-data/java21/snapshot.ts";

const minimumByTopic = {
  fundamentals: 15,
  objectOriented: 15,
  generics: 12,
  streams: 20,
  exceptions: 5,
  concurrency: 7,
  io: 5,
  jdbc: 3,
  modules: 5,
  localization: 5,
} as const;

function markdownText(
  blocks: Array<{ type: string; markdown?: string }>,
): string {
  return blocks
    .map((block) => (block.type === "markdown" ? (block.markdown ?? "") : ""))
    .join("\n");
}

describe("Java 21 seed bank quality", () => {
  it("contains at least 100 unique, stable questions", () => {
    expect(java21Questions.length).toBeGreaterThanOrEqual(100);
    expect(new Set(java21Questions.map((question) => question.id)).size).toBe(
      java21Questions.length,
    );
    expect(
      new Set(java21Questions.map((question) => question.initialRevisionId)).size,
    ).toBe(java21Questions.length);
    expect(new Set(java21Questions.map((question) => question.slug)).size).toBe(
      java21Questions.length,
    );
  });

  it("meets the planned objective distribution", () => {
    const counts = Object.fromEntries(
      topics.map((topic) => [
        topic.key,
        java21Questions.filter((question) => question.topic === topic.key).length,
      ]),
    );
    for (const [topic, minimum] of Object.entries(minimumByTopic)) {
      expect(counts[topic], `${topic} coverage`).toBeGreaterThanOrEqual(minimum);
    }
  });

  it("keeps the bank difficult and code-centered", () => {
    const averageDifficulty =
      java21Questions.reduce(
        (total, question) => total + question.content.difficulty,
        0,
      ) / java21Questions.length;
    const questionsWithCode = java21Questions.filter((question) =>
      question.content.stem.some((block) => block.type === "code"),
    ).length;

    expect(averageDifficulty).toBeGreaterThanOrEqual(4.2);
    expect(questionsWithCode / java21Questions.length).toBeGreaterThanOrEqual(0.8);
  });

  it("gives every realistic option a misconception-specific rationale", () => {
    for (const question of java21Questions) {
      expect(question.content.options.length, question.slug).toBeGreaterThanOrEqual(4);
      expect(question.content.options.length, question.slug).toBeLessThanOrEqual(6);
      expect(
        new Set(
          question.content.options.map((option) =>
            markdownText(option.content).trim(),
          ),
        ).size,
        question.slug,
      ).toBe(question.content.options.length);

      for (const option of question.content.options) {
        expect(option.rationale, `${question.slug} option ${option.key}`).toBeDefined();
        expect(
          markdownText(option.rationale ?? []).trim().length,
          `${question.slug} option ${option.key}`,
        ).toBeGreaterThanOrEqual(35);
      }
    }
  });

  it("provides substantial explanations and official references", () => {
    for (const question of java21Questions) {
      expect(
        markdownText(question.content.explanation).trim().length,
        question.slug,
      ).toBeGreaterThanOrEqual(140);
      expect(question.content.referenceLinks.length, question.slug).toBeGreaterThan(0);
      for (const reference of question.content.referenceLinks) {
        expect(new URL(reference.url).hostname, question.slug).toBe("docs.oracle.com");
      }
    }
  });

  it("marks most code questions for javac verification", () => {
    const verified = java21Questions.filter(
      (question) => question.verification !== undefined,
    ).length;
    expect(verified).toBeGreaterThanOrEqual(75);
  });

  it("keeps future bundled revisions aligned with server identities", () => {
    const original = java21Questions.at(0);
    if (!original) throw new Error("The Java 21 seed bank is empty");
    const originalBundle = toBundledQuestion(original);
    const revisedBundle = toBundledQuestion({ ...original, version: 2 });

    expect(revisedBundle.version).toBe(2);
    expect(revisedBundle.contentHash).not.toBe(originalBundle.contentHash);
    expect(revisedBundle.options.map((option) => option.id)).toEqual(
      original.content.options.map((_, position) =>
        stableOptionId(original.sequence, position, 2),
      ),
    );
  });
});
