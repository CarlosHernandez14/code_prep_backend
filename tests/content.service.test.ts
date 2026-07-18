import { describe, expect, it } from "vitest";

import type { ContentRepository } from "../src/modules/content/content.repository.ts";
import { ContentService } from "../src/modules/content/content.service.ts";

describe("ContentService bootstrap consistency", () => {
  it("captures the change cursor before reading the question snapshot", async () => {
    const calls: string[] = [];
    const timestamp = new Date("2026-07-16T00:00:00.000Z");
    const repository = {
      latestCursor: () => {
        calls.push("cursor");
        return Promise.resolve(41n);
      },
      findCertificationSnapshot: () => {
        calls.push("snapshot");
        return Promise.resolve({
          id: "certification-id",
          slug: "java-se-21",
          examCode: "1Z0-830",
          title: "Java SE 21 Developer Professional",
          javaVersion: 21,
          description: "Advanced Java 21 practice",
          isActive: true,
          createdAt: timestamp,
          updatedAt: timestamp,
          topics: [],
          questions: [],
        });
      },
    } as unknown as ContentRepository;

    const result = await new ContentService(repository).bootstrap("java-se-21");

    expect(calls).toEqual(["cursor", "snapshot"]);
    expect(result.cursor).toBe("41");
    expect(result.questions).toEqual([]);
  });
});
