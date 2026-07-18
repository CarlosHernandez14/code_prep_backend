import { z } from "zod";

const stepListSchema = z.array(z.number().int().min(1).max(43_200)).min(1).max(10);

export const studySettingsSchema = z
  .object({
    desiredRetention: z.number().min(0.8).max(0.97),
    learningStepsMinutes: stepListSchema,
    relearningStepsMinutes: stepListSchema,
    maximumIntervalDays: z.number().int().min(1).max(36_500),
    dailyNewLimit: z.number().int().min(0).max(500),
    dailyReviewLimit: z.number().int().min(1).max(2_000),
  })
  .strict();

const schedulerStateSchema = z.record(z.string(), z.unknown());

export const reviewEventInputSchema = z
  .object({
    clientEventId: z.uuid(),
    questionId: z.uuid(),
    questionContentVersion: z.number().int().positive(),
    rating: z.enum(["AGAIN", "HARD", "GOOD", "EASY"]),
    wasCorrect: z.boolean(),
    selectedOptionIds: z.array(z.uuid()).max(12).default([]),
    reviewedAt: z.string().datetime({ offset: true }),
    durationMs: z.number().int().nonnegative().max(3_600_000).optional(),
    previousSchedulerState: schedulerStateSchema.optional(),
    resultingSchedulerState: schedulerStateSchema,
    card: z
      .object({
        dueAt: z.string().datetime({ offset: true }),
        state: z.enum(["NEW", "LEARNING", "REVIEW", "RELEARNING"]),
        scheduledDays: z.number().int().nonnegative(),
        stability: z.number().nonnegative().optional(),
        difficulty: z.number().min(0).max(10).optional(),
        elapsedDays: z.number().int().nonnegative(),
        step: z.number().int().nonnegative().optional(),
        repetitions: z.number().int().nonnegative(),
        lapses: z.number().int().nonnegative(),
      })
      .strict(),
  })
  .strict();

export const reviewSyncSchema = z
  .object({
    events: z.array(reviewEventInputSchema).min(1).max(200),
  })
  .strict()
  .superRefine((value, context) => {
    const ids = new Set(value.events.map((event) => event.clientEventId));
    if (ids.size !== value.events.length) {
      context.addIssue({
        code: "custom",
        path: ["events"],
        message: "clientEventId values must be unique within a batch",
      });
    }
  });

export const reviewChangesQuerySchema = z.object({
  cursor: z.string().regex(/^\d+$/).default("0"),
  limit: z.coerce.number().int().min(1).max(500).default(200),
});

export type StudySettingsInput = z.infer<typeof studySettingsSchema>;
export type ReviewEventInput = z.infer<typeof reviewEventInputSchema>;
