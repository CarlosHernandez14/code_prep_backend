# CodePrep API

Express 5 + TypeScript + Prisma 7 backend for the CodePrep Java SE 21 certification app.

## Local setup

```bash
cp .env.example .env
npm ci
npm run db:migrate:deploy
npm run db:seed
npm run dev
```

`DATABASE_URL` must use the Supabase transaction-mode pooler for runtime traffic. `DIRECT_URL` must use the session-mode pooler (or a true direct connection) for Prisma CLI commands and migrations.

The local development server defaults to port `3000`. If that port is occupied:

```bash
PORT=3100 npm run dev
```

## Request logging

Every request emits a structured start record and a completion record containing
the HTTP method, original URL, status, elapsed time, and `x-request-id`. Expected
4xx failures are warnings, while 5xx failures and unexpected database-pool errors
are errors. Validation and application failures emit an additional reason record.

Development logs are human-readable by default. Set `LOG_PRETTY=false` to inspect
the same JSON records written in production and captured by Vercel. Authorization,
cookie, admin-key, password, and token fields are redacted; request and response
bodies are not logged.

Flutter sends its own `x-request-id`, so the same value can be searched in the
mobile debug console and backend logs when troubleshooting a sync request.

## Main endpoints

```text
GET  /health/live
GET  /health/ready

GET  /api/v1/content/manifest
GET  /api/v1/content/bootstrap?certification=java-se-21
GET  /api/v1/content/changes?cursor=0&limit=100

POST  /api/v1/admin/questions
PATCH /api/v1/admin/questions/:questionId
POST  /api/v1/admin/questions/:questionId/publish
POST  /api/v1/admin/questions/:questionId/archive

GET  /api/v1/study/profile
PUT  /api/v1/study/settings
POST /api/v1/study/reviews/sync
GET  /api/v1/study/reviews/changes?cursor=0&limit=200
```

Admin endpoints require `x-admin-api-key`. Study endpoints require a Supabase access token in `Authorization: Bearer <token>`.

## Content workflow

1. Create a question draft through the admin API.
2. Replace the current draft using `expectedVersion` for optimistic concurrency.
3. Publish it. Publication and the cursor-based `ContentChange` snapshot are written in one transaction.
4. Flutter receives the upsert through bootstrap or `/content/changes`.
5. Archive obsolete questions to emit a tombstone while preserving review history.

Never edit published question rows directly in PostgreSQL. Direct edits bypass Zod validation, revision handling, hashes, and the content-change feed. Prisma Studio is useful for inspection, but admin writes should go through the API until an admin UI is added.

## Java 21 seed-bank workflow

The authoritative question source is `prisma/seed-data/java21`. Each question has
a permanent numeric sequence that determines its stable question ID. Never
renumber or reuse a sequence. New questions start at content version 1; when an
existing seeded question changes, add or increment its `version` field. The seed
will abort instead of publishing content under the wrong revision number.

Prepare and verify the bank before changing a database:

```bash
npm run seed:validate
npm run seed:verify-java
npm run seed:export-flutter
npm run seed:check-flutter
```

The Java verifier compiles or runs the marked examples with `javac --release 21`.
The export command generates Flutter's offline JSON from the same TypeScript
source; check mode fails if that asset is stale.

After those checks pass, publish the deterministic bank and inspect the result:

```bash
npm run seed:report
npm run db:seed
npm run db:seed
npm run seed:report
```

The second seed run is an idempotency check and should report every managed
question unchanged. Pruning archives only deterministic seed-owned questions and
the three explicit legacy seed IDs; questions created later through the admin API
are preserved. A pending draft on a seed-managed question stops the run so editor
work cannot be overwritten silently.

## Validation

```bash
npm run prisma:validate
npm test
npm run build:vercel
npm run seed:check-flutter
```

`npm test` is self-contained for the backend repository. Run `npm run
test:workspace` when both this repository and the sibling Flutter project are
available; it additionally verifies that Flutter's bundled question bank exactly
matches the authoritative TypeScript seed.

`npm run build:vercel` is the full deployment gate: Prisma validation,
Vercel environment checks, strict typing, lint, backend tests, and a zero-listener
smoke test of the exact default-exported Express handler. The real platform
artifact is created by `vercel build` in `.vercel/output` and can then be checked
with `npm run verify:vercel-output`.

The Vercel deployment design and verification matrix are documented in [docs/VERCEL_DEPLOYMENT.md](docs/VERCEL_DEPLOYMENT.md).
