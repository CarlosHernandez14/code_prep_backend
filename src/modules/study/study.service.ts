import { StudyRepository } from "./study.repository.ts";
import type { ReviewEventInput, StudySettingsInput } from "./study.schemas.ts";

function serializeSettings(settings: {
  desiredRetention: number;
  learningStepsMinutes: number[];
  relearningStepsMinutes: number[];
  maximumIntervalDays: number;
  dailyNewLimit: number;
  dailyReviewLimit: number;
  algorithmVersion: string;
  algorithmParameters: unknown;
  updatedAt: Date;
}) {
  return {
    desiredRetention: settings.desiredRetention,
    learningStepsMinutes: settings.learningStepsMinutes,
    relearningStepsMinutes: settings.relearningStepsMinutes,
    maximumIntervalDays: settings.maximumIntervalDays,
    dailyNewLimit: settings.dailyNewLimit,
    dailyReviewLimit: settings.dailyReviewLimit,
    algorithmVersion: settings.algorithmVersion,
    algorithmParameters: settings.algorithmParameters,
    updatedAt: settings.updatedAt.toISOString(),
  };
}

export class StudyService {
  constructor(private readonly repository = new StudyRepository()) {}

  async profile(userId: string) {
    const profile = await this.repository.profile(userId);
    return {
      settings: serializeSettings(profile.settings),
      reviewCursor: profile.reviewCursor.toString(),
      dueCount: profile.dueCount,
    };
  }

  async updateSettings(userId: string, input: StudySettingsInput) {
    return serializeSettings(await this.repository.updateSettings(userId, input));
  }

  async syncReviews(userId: string, events: ReviewEventInput[]) {
    const result = await this.repository.syncReviews(userId, events);
    return { ...result, cursor: result.cursor.toString() };
  }

  async reviewChanges(userId: string, cursor: string, limit: number) {
    const rows = await this.repository.reviewChanges(userId, BigInt(cursor), limit);
    const hasMore = rows.length > limit;
    const page = hasMore ? rows.slice(0, limit) : rows;
    const nextCursor = page.at(-1)?.sequence ?? BigInt(cursor);
    return {
      events: page.map((event) => ({
        sequence: event.sequence.toString(),
        clientEventId: event.clientEventId,
        questionId: event.questionId,
        questionContentVersion: event.questionContentVersion,
        rating: event.rating.toLowerCase(),
        wasCorrect: event.wasCorrect,
        selectedOptionIds: event.selectedOptionIds,
        reviewedAt: event.reviewedAt.toISOString(),
        durationMs: event.durationMs,
        previousSchedulerState: event.previousSchedulerState,
        resultingSchedulerState: event.resultingSchedulerState,
      })),
      nextCursor: nextCursor.toString(),
      hasMore,
    };
  }
}
