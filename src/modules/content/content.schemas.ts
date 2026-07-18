import { z } from "zod";

export const markdownBlockSchema = z
  .object({
    type: z.literal("markdown"),
    markdown: z.string().trim().min(1).max(30_000),
  })
  .strict();

export const codeBlockSchema = z
  .object({
    type: z.literal("code"),
    language: z.literal("java").default("java"),
    source: z.string().min(1).max(50_000),
    fileName: z.string().trim().min(1).max(160).optional(),
    startLine: z.number().int().positive().default(1),
    highlightedLines: z.array(z.number().int().positive()).max(100).default([]),
    showLineNumbers: z.boolean().default(true),
  })
  .strict();

export const contentBlockSchema = z.discriminatedUnion("type", [markdownBlockSchema, codeBlockSchema]);
export const contentBlocksSchema = z.array(contentBlockSchema).min(1).max(50);

export const referenceLinkSchema = z
  .object({
    label: z.string().trim().min(1).max(160),
    url: z.url(),
  })
  .strict();

export const questionOptionInputSchema = z
  .object({
    key: z.string().trim().min(1).max(8).regex(/^[A-Z0-9]+$/),
    content: contentBlocksSchema,
    rationale: contentBlocksSchema.optional(),
    isCorrect: z.boolean(),
  })
  .strict();

const questionContentBaseSchema = z
  .object({
    kind: z.enum(["SINGLE_CHOICE", "MULTIPLE_CHOICE"]),
    difficulty: z.number().int().min(1).max(5),
    tags: z.array(z.string().trim().min(1).max(60)).max(30).default([]),
    stem: contentBlocksSchema,
    options: z.array(questionOptionInputSchema).min(2).max(12),
    explanation: contentBlocksSchema,
    referenceLinks: z.array(referenceLinkSchema).max(20).default([]),
  })
  .strict();

export const questionContentInputSchema = questionContentBaseSchema.superRefine((value, context) => {
  const optionKeys = new Set(value.options.map((option) => option.key));
  if (optionKeys.size !== value.options.length) {
    context.addIssue({
      code: "custom",
      path: ["options"],
      message: "Option keys must be unique",
    });
  }

  const correctCount = value.options.filter((option) => option.isCorrect).length;
  if (value.kind === "SINGLE_CHOICE" && correctCount !== 1) {
    context.addIssue({
      code: "custom",
      path: ["options"],
      message: "A single-choice question must have exactly one correct option",
    });
  }
  if (value.kind === "MULTIPLE_CHOICE" && correctCount < 1) {
    context.addIssue({
      code: "custom",
      path: ["options"],
      message: "A multiple-choice question must have at least one correct option",
    });
  }
});

export const createQuestionSchema = z
  .object({
    certificationId: z.uuid(),
    topicId: z.uuid(),
    slug: z.string().trim().min(3).max(120).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
    content: questionContentInputSchema,
  })
  .strict();

export const replaceQuestionDraftSchema = z
  .object({
    expectedVersion: z.number().int().nonnegative(),
    topicId: z.uuid().optional(),
    slug: z.string().trim().min(3).max(120).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).optional(),
    content: questionContentInputSchema,
  })
  .strict();

export const questionIdParamsSchema = z.object({ questionId: z.uuid() });

export const bootstrapQuerySchema = z.object({
  certification: z.string().trim().min(1).max(80).default("java-se-21"),
});

export const changesQuerySchema = z.object({
  cursor: z.string().regex(/^\d+$/).default("0"),
  limit: z.coerce.number().int().min(1).max(250).default(100),
});

export type ContentBlock = z.infer<typeof contentBlockSchema>;
export type QuestionContentInput = z.infer<typeof questionContentInputSchema>;
export type CreateQuestionInput = z.infer<typeof createQuestionSchema>;
export type ReplaceQuestionDraftInput = z.infer<typeof replaceQuestionDraftSchema>;
