import type { Prisma } from "../../generated/prisma/client.ts";
import { prisma } from "../../infrastructure/database/prisma.ts";
import type { ReviewEventInput, StudySettingsInput } from "./study.schemas.ts";

export class StudyRepository {
  async profile(userId: string) {
    return prisma.$transaction(async (transaction) => {
      await transaction.userProfile.upsert({
        where: { id: userId },
        create: { id: userId },
        update: {},
      });
      const settings = await transaction.studySettings.upsert({
        where: { userId },
        create: { userId },
        update: {},
      });
      const [latestEvent, dueCount] = await Promise.all([
        transaction.reviewEvent.aggregate({ where: { userId }, _max: { sequence: true } }),
        transaction.reviewCard.count({
          where: {
            userId,
            dueAt: { lte: new Date() },
            question: { status: "ACTIVE" },
          },
        }),
      ]);
      return {
        settings,
        reviewCursor: latestEvent._max.sequence ?? 0n,
        dueCount,
      };
    });
  }

  async updateSettings(userId: string, input: StudySettingsInput) {
    return prisma.$transaction(async (transaction) => {
      await transaction.userProfile.upsert({
        where: { id: userId },
        create: { id: userId },
        update: {},
      });
      return transaction.studySettings.upsert({
        where: { userId },
        create: { userId, ...input },
        update: input,
      });
    });
  }

  async syncReviews(userId: string, events: ReviewEventInput[]) {
    return prisma.$transaction(
      async (transaction) => {
        await transaction.userProfile.upsert({
          where: { id: userId },
          create: { id: userId },
          update: {},
        });

        const ids = events.map((event) => event.clientEventId);
        const existing = await transaction.reviewEvent.findMany({
          where: { clientEventId: { in: ids }, userId },
          select: { clientEventId: true },
        });
        const existingIds = new Set(existing.map((event) => event.clientEventId));
        const newEvents = events.filter((event) => !existingIds.has(event.clientEventId));

        if (newEvents.length > 0) {
          await transaction.reviewEvent.createMany({
            data: newEvents.map((event) => ({
              clientEventId: event.clientEventId,
              userId,
              questionId: event.questionId,
              questionContentVersion: event.questionContentVersion,
              rating: event.rating,
              wasCorrect: event.wasCorrect,
              selectedOptionIds: event.selectedOptionIds,
              reviewedAt: new Date(event.reviewedAt),
              durationMs: event.durationMs ?? null,
              ...(event.previousSchedulerState
                ? { previousSchedulerState: event.previousSchedulerState as Prisma.InputJsonValue }
                : {}),
              resultingSchedulerState: event.resultingSchedulerState as Prisma.InputJsonValue,
            })),
            skipDuplicates: true,
          });
        }

        for (const event of newEvents.toSorted(
          (left, right) =>
            new Date(left.reviewedAt).getTime() -
            new Date(right.reviewedAt).getTime(),
        )) {
          const current = await transaction.reviewCard.findUnique({
            where: { userId_questionId: { userId, questionId: event.questionId } },
          });
          const reviewedAt = new Date(event.reviewedAt);
          if (current?.lastReviewedAt && current.lastReviewedAt > reviewedAt) {
            continue;
          }

          const cardData = {
            dueAt: new Date(event.card.dueAt),
            state: event.card.state,
            scheduledDays: event.card.scheduledDays,
            stability: event.card.stability ?? null,
            difficulty: event.card.difficulty ?? null,
            elapsedDays: event.card.elapsedDays,
            step: event.card.step ?? null,
            repetitions: event.card.repetitions,
            lapses: event.card.lapses,
            lastReviewedAt: reviewedAt,
            schedulerState: event.resultingSchedulerState as Prisma.InputJsonValue,
          };

          await transaction.reviewCard.upsert({
            where: { userId_questionId: { userId, questionId: event.questionId } },
            create: { userId, questionId: event.questionId, ...cardData },
            update: cardData,
          });
        }

        const latest = await transaction.reviewEvent.aggregate({
          where: { userId },
          _max: { sequence: true },
        });
        return {
          acceptedEventIds: newEvents.map((event) => event.clientEventId),
          duplicateEventIds: existing.map((event) => event.clientEventId),
          cursor: latest._max.sequence ?? 0n,
        };
      },
      { isolationLevel: "Serializable" },
    );
  }

  async reviewChanges(userId: string, after: bigint, limit: number) {
    return prisma.reviewEvent.findMany({
      where: { userId, sequence: { gt: after } },
      orderBy: { sequence: "asc" },
      take: limit + 1,
    });
  }
}
