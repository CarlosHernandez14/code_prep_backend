import { Prisma } from "../src/generated/prisma/client.ts";
import { databasePool, prisma } from "../src/infrastructure/database/prisma.ts";

try {
  const certification = await prisma.certification.findUnique({
    where: { slug: "java-se-21" },
    select: { id: true, slug: true, examCode: true, title: true },
  });
  if (!certification) throw new Error("Java SE 21 certification is not seeded");

  const [statusCounts, topicCounts, latestChange, activeWithoutRationales] =
    await Promise.all([
      prisma.question.groupBy({
        by: ["status"],
        where: { certificationId: certification.id },
        _count: { _all: true },
      }),
      prisma.topic.findMany({
        where: { certificationId: certification.id },
        orderBy: { sortOrder: "asc" },
        select: {
          slug: true,
          title: true,
          _count: {
            select: { questions: { where: { status: "ACTIVE" } } },
          },
        },
      }),
      prisma.contentChange.aggregate({ _max: { cursor: true } }),
      prisma.questionOption.count({
        where: {
          rationale: { equals: Prisma.DbNull },
          revision: {
            status: "PUBLISHED",
            publishedFor: {
              certificationId: certification.id,
              status: "ACTIVE",
            },
          },
        },
      }),
    ]);

  process.stdout.write(
    `${JSON.stringify(
      {
        certification,
        latestCursor: (latestChange._max.cursor ?? 0n).toString(),
        statusCounts: Object.fromEntries(
          statusCounts.map((row) => [row.status, row._count._all]),
        ),
        activeQuestionsByTopic: Object.fromEntries(
          topicCounts.map((topic) => [topic.slug, topic._count.questions]),
        ),
        activePublishedOptionsWithoutRationales: activeWithoutRationales,
      },
      null,
      2,
    )}\n`,
  );
} finally {
  await prisma.$disconnect();
  await databasePool.end();
}
