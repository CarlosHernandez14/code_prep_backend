CREATE SCHEMA IF NOT EXISTS "public";

CREATE TYPE "QuestionKind" AS ENUM ('SINGLE_CHOICE', 'MULTIPLE_CHOICE');
CREATE TYPE "QuestionStatus" AS ENUM ('DRAFT', 'ACTIVE', 'ARCHIVED');
CREATE TYPE "RevisionStatus" AS ENUM ('DRAFT', 'PUBLISHED', 'SUPERSEDED');
CREATE TYPE "ContentEntityType" AS ENUM ('CERTIFICATION', 'TOPIC', 'QUESTION');
CREATE TYPE "ContentOperation" AS ENUM ('UPSERT', 'DELETE');
CREATE TYPE "ReviewRating" AS ENUM ('AGAIN', 'HARD', 'GOOD', 'EASY');
CREATE TYPE "ReviewCardState" AS ENUM ('NEW', 'LEARNING', 'REVIEW', 'RELEARNING');

CREATE TABLE "Certification" (
    "id" UUID NOT NULL,
    "slug" VARCHAR(80) NOT NULL,
    "examCode" VARCHAR(32) NOT NULL,
    "title" VARCHAR(160) NOT NULL,
    "javaVersion" INTEGER NOT NULL,
    "description" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,
    CONSTRAINT "Certification_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "Topic" (
    "id" UUID NOT NULL,
    "certificationId" UUID NOT NULL,
    "slug" VARCHAR(100) NOT NULL,
    "title" VARCHAR(160) NOT NULL,
    "objectiveCode" VARCHAR(40),
    "description" TEXT,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,
    CONSTRAINT "Topic_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "Question" (
    "id" UUID NOT NULL,
    "certificationId" UUID NOT NULL,
    "topicId" UUID NOT NULL,
    "slug" VARCHAR(120) NOT NULL,
    "status" "QuestionStatus" NOT NULL DEFAULT 'DRAFT',
    "currentVersion" INTEGER NOT NULL DEFAULT 0,
    "publishedRevisionId" UUID,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,
    "archivedAt" TIMESTAMPTZ(3),
    CONSTRAINT "Question_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "QuestionRevision" (
    "id" UUID NOT NULL,
    "questionId" UUID NOT NULL,
    "version" INTEGER NOT NULL,
    "status" "RevisionStatus" NOT NULL DEFAULT 'DRAFT',
    "kind" "QuestionKind" NOT NULL,
    "difficulty" INTEGER NOT NULL,
    "tags" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "stem" JSONB NOT NULL,
    "explanation" JSONB NOT NULL,
    "referenceLinks" JSONB,
    "contentHash" VARCHAR(64),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,
    "publishedAt" TIMESTAMPTZ(3),
    CONSTRAINT "QuestionRevision_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "QuestionOption" (
    "id" UUID NOT NULL,
    "revisionId" UUID NOT NULL,
    "key" VARCHAR(8) NOT NULL,
    "position" INTEGER NOT NULL,
    "content" JSONB NOT NULL,
    "rationale" JSONB,
    "isCorrect" BOOLEAN NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,
    CONSTRAINT "QuestionOption_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ContentChange" (
    "cursor" BIGSERIAL NOT NULL,
    "entityType" "ContentEntityType" NOT NULL,
    "entityId" UUID NOT NULL,
    "operation" "ContentOperation" NOT NULL,
    "payload" JSONB,
    "contentHash" VARCHAR(64),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ContentChange_pkey" PRIMARY KEY ("cursor")
);

CREATE TABLE "UserProfile" (
    "id" UUID NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,
    CONSTRAINT "UserProfile_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "StudySettings" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "desiredRetention" DOUBLE PRECISION NOT NULL DEFAULT 0.9,
    "learningStepsMinutes" INTEGER[] DEFAULT ARRAY[1, 10]::INTEGER[],
    "relearningStepsMinutes" INTEGER[] DEFAULT ARRAY[10]::INTEGER[],
    "maximumIntervalDays" INTEGER NOT NULL DEFAULT 3650,
    "dailyNewLimit" INTEGER NOT NULL DEFAULT 10,
    "dailyReviewLimit" INTEGER NOT NULL DEFAULT 100,
    "algorithmVersion" VARCHAR(40) NOT NULL DEFAULT 'fsrs-6',
    "algorithmParameters" JSONB,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,
    CONSTRAINT "StudySettings_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ReviewCard" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "questionId" UUID NOT NULL,
    "dueAt" TIMESTAMPTZ(3) NOT NULL,
    "state" "ReviewCardState" NOT NULL DEFAULT 'NEW',
    "scheduledDays" INTEGER NOT NULL DEFAULT 0,
    "stability" DOUBLE PRECISION,
    "difficulty" DOUBLE PRECISION,
    "elapsedDays" INTEGER NOT NULL DEFAULT 0,
    "step" INTEGER,
    "repetitions" INTEGER NOT NULL DEFAULT 0,
    "lapses" INTEGER NOT NULL DEFAULT 0,
    "lastReviewedAt" TIMESTAMPTZ(3),
    "schedulerState" JSONB NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,
    CONSTRAINT "ReviewCard_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ReviewEvent" (
    "sequence" BIGSERIAL NOT NULL,
    "clientEventId" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "questionId" UUID NOT NULL,
    "questionContentVersion" INTEGER NOT NULL,
    "rating" "ReviewRating" NOT NULL,
    "wasCorrect" BOOLEAN NOT NULL,
    "selectedOptionIds" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "reviewedAt" TIMESTAMPTZ(3) NOT NULL,
    "durationMs" INTEGER,
    "previousSchedulerState" JSONB,
    "resultingSchedulerState" JSONB NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ReviewEvent_pkey" PRIMARY KEY ("sequence")
);

CREATE UNIQUE INDEX "Certification_slug_key" ON "Certification"("slug");
CREATE UNIQUE INDEX "Certification_examCode_key" ON "Certification"("examCode");
CREATE INDEX "Topic_certificationId_sortOrder_idx" ON "Topic"("certificationId", "sortOrder");
CREATE UNIQUE INDEX "Topic_certificationId_slug_key" ON "Topic"("certificationId", "slug");
CREATE UNIQUE INDEX "Question_publishedRevisionId_key" ON "Question"("publishedRevisionId");
CREATE INDEX "Question_certificationId_status_updatedAt_idx" ON "Question"("certificationId", "status", "updatedAt");
CREATE INDEX "Question_topicId_status_idx" ON "Question"("topicId", "status");
CREATE UNIQUE INDEX "Question_certificationId_slug_key" ON "Question"("certificationId", "slug");
CREATE INDEX "QuestionRevision_questionId_status_idx" ON "QuestionRevision"("questionId", "status");
CREATE UNIQUE INDEX "QuestionRevision_questionId_version_key" ON "QuestionRevision"("questionId", "version");
CREATE UNIQUE INDEX "QuestionOption_revisionId_key_key" ON "QuestionOption"("revisionId", "key");
CREATE UNIQUE INDEX "QuestionOption_revisionId_position_key" ON "QuestionOption"("revisionId", "position");
CREATE INDEX "ContentChange_entityType_cursor_idx" ON "ContentChange"("entityType", "cursor");
CREATE INDEX "ContentChange_createdAt_idx" ON "ContentChange"("createdAt");
CREATE UNIQUE INDEX "StudySettings_userId_key" ON "StudySettings"("userId");
CREATE INDEX "ReviewCard_userId_dueAt_idx" ON "ReviewCard"("userId", "dueAt");
CREATE UNIQUE INDEX "ReviewCard_userId_questionId_key" ON "ReviewCard"("userId", "questionId");
CREATE UNIQUE INDEX "ReviewEvent_clientEventId_key" ON "ReviewEvent"("clientEventId");
CREATE INDEX "ReviewEvent_userId_sequence_idx" ON "ReviewEvent"("userId", "sequence");
CREATE INDEX "ReviewEvent_userId_questionId_reviewedAt_idx" ON "ReviewEvent"("userId", "questionId", "reviewedAt");

ALTER TABLE "Topic" ADD CONSTRAINT "Topic_certificationId_fkey" FOREIGN KEY ("certificationId") REFERENCES "Certification"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Question" ADD CONSTRAINT "Question_certificationId_fkey" FOREIGN KEY ("certificationId") REFERENCES "Certification"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Question" ADD CONSTRAINT "Question_topicId_fkey" FOREIGN KEY ("topicId") REFERENCES "Topic"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Question" ADD CONSTRAINT "Question_publishedRevisionId_fkey" FOREIGN KEY ("publishedRevisionId") REFERENCES "QuestionRevision"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "QuestionRevision" ADD CONSTRAINT "QuestionRevision_questionId_fkey" FOREIGN KEY ("questionId") REFERENCES "Question"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "QuestionOption" ADD CONSTRAINT "QuestionOption_revisionId_fkey" FOREIGN KEY ("revisionId") REFERENCES "QuestionRevision"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "StudySettings" ADD CONSTRAINT "StudySettings_userId_fkey" FOREIGN KEY ("userId") REFERENCES "UserProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ReviewCard" ADD CONSTRAINT "ReviewCard_userId_fkey" FOREIGN KEY ("userId") REFERENCES "UserProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ReviewCard" ADD CONSTRAINT "ReviewCard_questionId_fkey" FOREIGN KEY ("questionId") REFERENCES "Question"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "ReviewEvent" ADD CONSTRAINT "ReviewEvent_userId_fkey" FOREIGN KEY ("userId") REFERENCES "UserProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ReviewEvent" ADD CONSTRAINT "ReviewEvent_questionId_fkey" FOREIGN KEY ("questionId") REFERENCES "Question"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
