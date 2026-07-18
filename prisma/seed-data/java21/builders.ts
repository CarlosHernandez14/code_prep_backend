import { questionContentInputSchema } from "../../../src/modules/content/content.schemas.ts";
import { referenceLinksByTopic } from "./catalog.ts";
import { stableInitialRevisionId, stableQuestionId } from "./ids.ts";
import { topicIds, type QuestionSpec, type SeedCodeBlock, type SeedQuestion } from "./types.ts";

const optionKeys = ["A", "B", "C", "D", "E", "F"] as const;

function codeBlocks(code: SeedCodeBlock | SeedCodeBlock[] | undefined) {
  if (code === undefined) return [];
  return (Array.isArray(code) ? code : [code]).map((block) => ({
    type: "code" as const,
    language: "java" as const,
    source: block.source,
    fileName: block.fileName,
    startLine: block.startLine ?? 1,
    highlightedLines: block.highlightedLines ?? [],
    showLineNumbers: true,
  }));
}

export function defineQuestion(spec: QuestionSpec): SeedQuestion {
  const version = spec.version ?? 1;
  if (!Number.isSafeInteger(version) || version < 1) {
    throw new Error(`${spec.slug} must define a positive integer content version`);
  }
  if (spec.options.length < 4 || spec.options.length > optionKeys.length) {
    throw new Error(`${spec.slug} must define between four and six answer options`);
  }
  const correctCount = spec.options.filter((option) => option.correct === true).length;
  if (correctCount === 0) {
    throw new Error(`${spec.slug} must define at least one correct answer`);
  }

  const content = questionContentInputSchema.parse({
    kind: correctCount === 1 ? "SINGLE_CHOICE" : "MULTIPLE_CHOICE",
    difficulty: spec.difficulty,
    tags: ["1z0-830", "java-21", ...spec.tags],
    stem: [
      { type: "markdown", markdown: spec.prompt },
      ...codeBlocks(spec.code),
    ],
    options: spec.options.map((option, index) => ({
      key: optionKeys[index],
      content: [{ type: "markdown", markdown: option.text }],
      rationale: [{ type: "markdown", markdown: option.rationale }],
      isCorrect: option.correct === true,
    })),
    explanation: [{ type: "markdown", markdown: spec.explanation }],
    referenceLinks: spec.referenceLinks ?? referenceLinksByTopic[spec.topic],
  });

  return {
    sequence: spec.sequence,
    version,
    id: stableQuestionId(spec.sequence),
    initialRevisionId: stableInitialRevisionId(spec.sequence),
    topicId: topicIds[spec.topic],
    topic: spec.topic,
    slug: spec.slug,
    content,
    ...(spec.verification ? { verification: spec.verification } : {}),
  };
}
