import { describe, expect, it } from "vitest";

import { contentHash } from "../src/modules/content/content.hash.ts";
import { questionContentInputSchema } from "../src/modules/content/content.schemas.ts";

function validQuestion() {
  return {
    kind: "SINGLE_CHOICE" as const,
    difficulty: 2,
    tags: ["compilation"],
    stem: [{ type: "markdown" as const, markdown: "What happens?" }],
    options: [
      {
        key: "A",
        content: [{ type: "markdown" as const, markdown: "It compiles." }],
        isCorrect: true,
      },
      {
        key: "B",
        content: [{ type: "markdown" as const, markdown: "It does not compile." }],
        isCorrect: false,
      },
    ],
    explanation: [{ type: "markdown" as const, markdown: "A short explanation." }],
    referenceLinks: [],
  };
}

describe("question content validation", () => {
  it("accepts a complete single-choice aggregate", () => {
    expect(questionContentInputSchema.safeParse(validQuestion()).success).toBe(true);
  });

  it("rejects more than one answer for a single-choice question", () => {
    const question = validQuestion();
    question.options[1]!.isCorrect = true;

    const result = questionContentInputSchema.safeParse(question);
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0]?.message).toContain("exactly one");
    }
  });

  it("rejects duplicate option keys", () => {
    const question = validQuestion();
    question.options[1]!.key = "A";
    expect(questionContentInputSchema.safeParse(question).success).toBe(false);
  });
});

describe("content hashing", () => {
  it("is independent of object key insertion order", () => {
    expect(contentHash({ beta: 2, alpha: { zeta: 3, eta: 4 } })).toBe(
      contentHash({ alpha: { eta: 4, zeta: 3 }, beta: 2 }),
    );
  });
});
