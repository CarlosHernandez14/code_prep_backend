import type { Prisma } from "../src/generated/prisma/client.ts";
import { prisma, databasePool } from "../src/infrastructure/database/prisma.ts";
import { ContentRepository } from "../src/modules/content/content.repository.ts";
import {
  certificationId,
  java21Questions,
  topics,
  validateSeedBank,
  type SeedQuestion,
} from "./seed-data/java21/index.ts";
import { stableOptionId } from "./seed-data/java21/ids.ts";
import { seedQuestionHash } from "./seed-data/java21/snapshot.ts";

const contentRepository = new ContentRepository();
const managedSeedQuestionIdPrefix = "21a08300-0000-4000-8000-";
const legacySeedQuestionIds = new Set([
  "5b2ea05e-624e-4ac2-9c62-6d4a1e28c201",
  "5b2ea05e-624e-4ac2-9c62-6d4a1e28c202",
  "5b2ea05e-624e-4ac2-9c62-6d4a1e28c203",
]);

interface SeedSummary {
  created: number;
  updated: number;
  unchanged: number;
  reactivated: number;
  archived: number;
}

function optionCreateData(seed: SeedQuestion) {
  return seed.content.options.map((option, position) => ({
    id: stableOptionId(seed.sequence, position, seed.version),
    key: option.key,
    position,
    content: option.content,
    ...(option.rationale ? { rationale: option.rationale } : {}),
    isCorrect: option.isCorrect,
  }));
}

function expectedPublishedHash(seed: SeedQuestion): string {
  return seedQuestionHash(seed);
}

async function createAndPublish(seed: SeedQuestion): Promise<void> {
  if (seed.version !== 1) {
    throw new Error(
      `New seed-managed question ${seed.slug} must start at version 1; received ${seed.version}`,
    );
  }
  await prisma.question.create({
    data: {
      id: seed.id,
      certificationId,
      topicId: seed.topicId,
      slug: seed.slug,
      revisions: {
        create: {
          id: seed.initialRevisionId,
          version: seed.version,
          kind: seed.content.kind,
          difficulty: seed.content.difficulty,
          tags: seed.content.tags,
          stem: seed.content.stem,
          explanation: seed.content.explanation,
          referenceLinks: seed.content.referenceLinks,
          options: { create: optionCreateData(seed) },
        },
      },
    },
  });
  await contentRepository.publishQuestion(seed.id);
}

async function ensureQuestion(seed: SeedQuestion, summary: SeedSummary): Promise<void> {
  const existing = await prisma.question.findUnique({
    where: { id: seed.id },
    include: {
      publishedRevision: { select: { contentHash: true } },
      revisions: {
        where: { status: "DRAFT" },
        select: { version: true },
        orderBy: { version: "desc" },
        take: 1,
      },
    },
  });

  if (!existing) {
    await createAndPublish(seed);
    summary.created += 1;
    return;
  }

  const pendingDraft = existing.revisions[0];
  if (pendingDraft) {
    if (
      existing.currentVersion === 0 &&
      pendingDraft.version === seed.version &&
      existing.slug === seed.slug &&
      existing.topicId === seed.topicId
    ) {
      await contentRepository.publishQuestion(seed.id);
      summary.created += 1;
      return;
    }
    throw new Error(
      `Seed-managed question ${seed.slug} has pending draft version ${pendingDraft.version}; publish or remove that draft before seeding`,
    );
  }

  const expectedHash = expectedPublishedHash(seed);
  const publishedMatches =
    existing.status === "ACTIVE" &&
    existing.currentVersion === seed.version &&
    existing.slug === seed.slug &&
    existing.topicId === seed.topicId &&
    existing.publishedRevision?.contentHash === expectedHash;
  if (publishedMatches) {
    summary.unchanged += 1;
    return;
  }

  const requiredVersion = existing.currentVersion + 1;
  if (seed.version !== requiredVersion) {
    throw new Error(
      `Content changed for ${seed.slug}; set version: ${requiredVersion} in its seed definition before publishing`,
    );
  }

  const wasArchived = existing.status === "ARCHIVED";
  if (wasArchived) {
    await prisma.question.update({
      where: { id: seed.id },
      data: { status: "DRAFT", archivedAt: null },
    });
  }

  const expectedVersion = existing.currentVersion;
  await contentRepository.replaceDraft(seed.id, {
    expectedVersion,
    topicId: seed.topicId,
    slug: seed.slug,
    content: seed.content,
  }, (position) => stableOptionId(seed.sequence, position, seed.version));
  await contentRepository.publishQuestion(seed.id);
  if (wasArchived) {
    summary.reactivated += 1;
  } else {
    summary.updated += 1;
  }
}

async function upsertCatalog(): Promise<void> {
  await prisma.certification.upsert({
    where: { id: certificationId },
    create: {
      id: certificationId,
      slug: "java-se-21",
      examCode: "1Z0-830",
      title: "Oracle Certified Professional: Java SE 21 Developer",
      javaVersion: 21,
      description:
        "Advanced original practice content aligned to the Oracle Java SE 21 Developer exam objectives.",
    },
    update: {
      slug: "java-se-21",
      examCode: "1Z0-830",
      title: "Oracle Certified Professional: Java SE 21 Developer",
      javaVersion: 21,
      description:
        "Advanced original practice content aligned to the Oracle Java SE 21 Developer exam objectives.",
      isActive: true,
    },
  });

  for (const topic of topics) {
    const data = {
      slug: topic.slug,
      title: topic.title,
      objectiveCode: topic.objectiveCode,
      description: topic.description,
      sortOrder: topic.sortOrder,
    } satisfies Pick<
      Prisma.TopicUncheckedCreateInput,
      "slug" | "title" | "objectiveCode" | "description" | "sortOrder"
    >;
    await prisma.topic.upsert({
      where: { id: topic.id },
      create: { id: topic.id, certificationId, ...data },
      update: data,
    });
  }
}

async function preflightDatabase(): Promise<void> {
  const seedIds = java21Questions.map((question) => question.id);
  const seedSlugs = java21Questions.map((question) => question.slug);
  const topicSeedIds = topics.map((topic) => topic.id);
  const topicSeedSlugs = topics.map((topic) => topic.slug);
  const [certificationById, certificationBySlug, existingTopics, existingQuestions] =
    await Promise.all([
      prisma.certification.findUnique({ where: { id: certificationId } }),
      prisma.certification.findUnique({ where: { slug: "java-se-21" } }),
      prisma.topic.findMany({
        where: {
          OR: [
            { id: { in: topicSeedIds } },
            { certificationId, slug: { in: topicSeedSlugs } },
          ],
        },
        select: { id: true, certificationId: true, slug: true },
      }),
      prisma.question.findMany({
        where: {
          OR: [
            { id: { in: seedIds } },
            { certificationId, slug: { in: seedSlugs } },
          ],
        },
        select: {
          id: true,
          certificationId: true,
          slug: true,
          currentVersion: true,
          revisions: {
            where: { status: "DRAFT" },
            select: { version: true },
            take: 1,
          },
        },
      }),
    ]);

  if (certificationById && certificationById.slug !== "java-se-21") {
    throw new Error(`Certification ID ${certificationId} is already used by ${certificationById.slug}`);
  }
  if (certificationBySlug && certificationBySlug.id !== certificationId) {
    throw new Error(`Certification slug java-se-21 is already used by ${certificationBySlug.id}`);
  }

  const topicById = new Map(topics.map((topic) => [topic.id, topic]));
  const topicBySlug = new Map(topics.map((topic) => [topic.slug, topic]));
  for (const existing of existingTopics) {
    const matchingId = topicById.get(existing.id);
    if (matchingId && existing.certificationId !== certificationId) {
      throw new Error(`Topic ID ${existing.id} belongs to another certification`);
    }
    const matchingSlug = topicBySlug.get(existing.slug);
    if (matchingSlug && existing.id !== matchingSlug.id) {
      throw new Error(`Topic slug ${existing.slug} is already used by ${existing.id}`);
    }
  }

  const questionById = new Map(java21Questions.map((question) => [question.id, question]));
  const questionBySlug = new Map(
    java21Questions.map((question) => [question.slug, question]),
  );
  for (const existing of existingQuestions) {
    const matchingId = questionById.get(existing.id);
    if (matchingId && existing.certificationId !== certificationId) {
      throw new Error(`Question ID ${existing.id} belongs to another certification`);
    }
    const matchingSlug = questionBySlug.get(existing.slug);
    if (matchingSlug && existing.id !== matchingSlug.id) {
      throw new Error(`Question slug ${existing.slug} is already used by ${existing.id}`);
    }
    if (matchingId && existing.currentVersion > 0 && existing.revisions[0]) {
      throw new Error(
        `Seed-managed question ${matchingId.slug} has pending draft version ${existing.revisions[0].version}`,
      );
    }
  }
}

function isManagedSeedQuestion(id: string): boolean {
  return id.startsWith(managedSeedQuestionIdPrefix) || legacySeedQuestionIds.has(id);
}

async function archiveQuestionsOutsideBank(summary: SeedSummary): Promise<void> {
  const seedIds = new Set(java21Questions.map((question) => question.id));
  const certificationQuestions = await prisma.question.findMany({
    where: {
      certificationId,
      status: { not: "ARCHIVED" },
    },
    select: { id: true },
  });
  const staleQuestions = certificationQuestions.filter(
    (question) => isManagedSeedQuestion(question.id) && !seedIds.has(question.id),
  );

  for (const question of staleQuestions) {
    await contentRepository.archiveQuestion(question.id);
    summary.archived += 1;
  }
}

async function main(): Promise<SeedSummary> {
  validateSeedBank(java21Questions);
  await preflightDatabase();
  await upsertCatalog();

  const summary: SeedSummary = {
    created: 0,
    updated: 0,
    unchanged: 0,
    reactivated: 0,
    archived: 0,
  };
  for (const question of java21Questions) {
    await ensureQuestion(question, summary);
  }
  await archiveQuestionsOutsideBank(summary);
  return summary;
}

try {
  const summary = await main();
  process.stdout.write(
    `Seeded ${java21Questions.length} Java SE 21 questions: ${JSON.stringify(summary)}\n`,
  );
} finally {
  await prisma.$disconnect();
  await databasePool.end();
}
