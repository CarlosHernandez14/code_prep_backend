import { readFile } from "node:fs/promises";
import { resolve } from "node:path";

import { describe, expect, it } from "vitest";

import {
  java21Questions,
  validateSeedBank,
} from "../prisma/seed-data/java21/index.ts";
import { toBundledSeedDocument } from "../prisma/seed-data/java21/snapshot.ts";

describe("Flutter seed export", () => {
  it("is generated exactly from the authoritative TypeScript bank", async () => {
    validateSeedBank(java21Questions);
    const target = resolve(
      import.meta.dirname,
      "../../codeprep/assets/seed/java21_questions.json",
    );
    const actual = await readFile(target, "utf8");
    const expected = `${JSON.stringify(toBundledSeedDocument(java21Questions), null, 2)}\n`;

    expect(actual).toBe(expected);
  });
});
