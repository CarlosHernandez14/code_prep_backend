# Vercel deployment pipeline

## Project summary

- Repository root: the backend directory itself. Set the Vercel **Root Directory** to `.` when this repository is connected directly. Use `backend` only if it later becomes part of a parent monorepo.
- Runtime: Express 5.2, TypeScript ESM, Node.js 22.
- Persistence: Prisma 7.8, PostgreSQL, and the Supabase transaction-mode pooler.
- Deployment shape: one native Vercel Express Function discovered from `src/app.ts`.
- Local-only listener: `src/main.ts` owns `app.listen()` and is not the Vercel entrypoint.

## Chosen deployment strategy

Vercel's native Express support recognizes `src/app.ts` because that file imports Express and default-exports the fully configured application. `src/index.ts` is only a compatibility re-export for local code. The platform turns the canonical application into one Node.js Function, so no `api/` shim, catch-all rewrite, legacy `builds` entry, or custom bundler is required. See [Express on Vercel](https://vercel.com/docs/frameworks/backend/express).

The project deliberately does not generate a decorative `dist/` directory for Vercel. The build hook is a fail-fast deployment gate; Vercel's framework builder creates the real deployment artifact in `.vercel/output`. This avoids a second module-resolution path around Prisma's generated client, its dynamically loaded PostgreSQL query compiler, and Pino's runtime files.

`src/infrastructure/database/prisma.ts` uses a module-scope pool with at most two connections per warm Function instance. It imports `attachDatabasePool` from the focused `@vercel/functions/db-connections` entrypoint so Fluid Compute can release idle clients without tracing unrelated Vercel helpers.

## `vercel.json` contract

The checked-in `vercel.json` is intentionally explicit and modern:

- schema: Vercel's published JSON schema;
- framework: `express`;
- install command: `npm ci --include=dev`, so TypeScript, ESLint, Vitest, and the build scripts remain available even if the build environment sets `NODE_ENV=production`;
- build command: `npm run build:vercel`;
- development command: `npm run dev`;
- Fluid Compute: enabled;
- primary region: `iad1`, close to the Supabase US-East pooler;
- Function source: `src/app.ts` with a 60-second request ceiling.

It contains no `builds`, `routes`, `rewrites`, `outputDirectory`, runtime override, memory override, or broad `includeFiles`. Vercel documents `builds` as legacy and uses source globs under `functions` for Function-specific settings. See [static project configuration](https://vercel.com/docs/project-configuration/vercel-json).

Do not add Prisma `includeFiles` preemptively. The output verifier will fail if the generated client or PostgreSQL compiler is missing; add the narrowest possible include only after a real `.vercel/output` inspection proves tracing omitted it.

## Build and verification flow

`npm ci --include=dev` first runs `postinstall`, which generates Prisma Client. Vercel then runs `npm run build:vercel`, whose stages are orchestrated by `scripts/run-vercel-build.ts`:

1. validate `prisma/schema.prisma`;
2. validate required Vercel environment variables when `VERCEL=1`;
3. run strict TypeScript validation;
4. run ESLint with zero warnings;
5. run deploy-safe backend tests;
6. reproduce Vercel's Express entrypoint discovery, import that exact default handler while network listeners are forbidden, and exercise `/health/live` entirely in memory.

The deploy-safe test set excludes `tests/flutter-seed-export.test.ts`. That contract reads the sibling Flutter repository, which is intentionally unavailable in a standalone backend clone. Use `npm run test:workspace` or `npm run seed:check-flutter` only in the parent workspace where both projects exist.

After a linked `vercel build`, run `npm run verify:vercel-output`. It checks that:

- Build Output API `config.json` is version 3;
- exactly one `*.func` artifact exists;
- `.vc-config.json` selects `nodejs22.x` and its handler exists;
- no `.env*` file was packaged;
- the estimated compressed Function size stays under the project's 225 MiB safety budget;
- generated Prisma Client is present;
- Prisma's PostgreSQL query compiler is present by filename or embedded import marker.

Vercel CLI writes the real artifact to `.vercel/output`; the CLI docs recommend pulling project settings before building locally. See [`vercel build`](https://vercel.com/docs/cli/build).

## CI and Git-based deployment

`.github/workflows/backend-ci.yml` is only a repository quality gate. It runs the locked install and complete deployment checks on pushes and pull requests; it does not authenticate to or deploy through Vercel.

Vercel's native GitHub integration owns deployment:

1. a push to a non-production branch creates a Preview deployment;
2. a push or merge to the configured production branch creates a Production deployment;
3. Vercel reads `vercel.json`, installs the locked dependencies, runs `npm run build:vercel`, and packages the native Express Function;
4. the deployment URL and status are reported back to GitHub as Vercel checks.

No `VERCEL_TOKEN`, `VERCEL_ORG_ID`, or `VERCEL_PROJECT_ID` GitHub secrets are needed for this standard Git integration. Vercel's Git integration uses its installed GitHub App rather than a repository deployment workflow.

## Vercel environment variables

Set these separately for Preview and Production in Vercel:

| Variable | Required | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | Yes | Supabase transaction-mode pooler used by request traffic |
| `SUPABASE_URL` | Yes | Supabase Auth issuer and JWKS origin |
| `ADMIN_API_KEY` | Yes | Independently generated server-only admin secret; use at least 32 random bytes |
| `CORS_ORIGINS` | For Flutter web | Comma-separated browser origins; native Flutter has no browser CORS origin |
| `LOG_LEVEL` | No | Structured logging threshold; defaults to `info` |
| `LOG_PRETTY` | No | Keep false or unset on Vercel so logs remain searchable JSON |
| `NODE_ENV` | Recommended | Set to `production` explicitly for Production deployments |

Do not place `DIRECT_URL` in the running Vercel Function. Keep it only in a trusted local or CI migration environment. The deployment gate checks the three required runtime variables without printing their values.

Generate a production admin key locally, for example with `openssl rand -hex 32`, and save it as a **Sensitive** Vercel environment variable. Use separate keys for Preview and Production. Never reuse a database password, Supabase anon key, service-role key, or JWT secret, and never embed this value in Flutter.

## Migration policy

- Commit every `prisma/migrations/**` directory.
- Create migrations against a development database.
- Use expand/contract migrations so the currently serving version remains compatible while a migration is applied.
- Run `npm run db:migrate:deploy` once from a trusted migration environment, using `DIRECT_URL`, before deploying code that requires the new schema.
- Never run migrations or the seed from every Vercel Function build; builds can overlap.
- Prefer an isolated Supabase project or branch for Preview deployments.

## Verification matrix

| Check | Command | Result |
| --- | --- | --- |
| Prisma generation and strict typing | `npm run typecheck` | Passed |
| Lint | `npm run lint` | Passed with zero warnings |
| Deploy-safe test suite | `npm run test:deploy` | Passed: 24 tests |
| Native handler/default export | `npm run verify:vercel-handler` | Passed without opening a listener |
| Synthetic output-verifier contracts | included in `npm run test:deploy` | Passed, including secret-file rejection |
| Complete local deployment gate | `npm run build:vercel` | Passed |
| Real Vercel artifact | `vercel build` | Pending project link and Vercel credentials |

## Local and Preview commands

Run the platform-independent gate first:

```bash
cd /path/to/codeprep-api
npm ci --include=dev
npm run build:vercel
```

After linking the backend Vercel project, you can optionally build and inspect the same Preview artifact locally:

```bash
npm_config_cache=/tmp/codeprep-npm-cache npx --yes vercel@56.3.1 pull --yes --environment=preview
npm_config_cache=/tmp/codeprep-npm-cache npx --yes vercel@56.3.1 build
npm run verify:vercel-output
```

Push the branch and smoke-test the Preview URL created by Vercel's Git integration:

- `GET /`
- `GET /health/live`
- `GET /health/ready`
- `GET /api/v1/content/manifest`
- `GET /api/v1/content/bootstrap?certification=java-se-21`
- an invalid cursor response;
- an allowed and denied CORS origin;
- request-ID correlation in Vercel Logs.

## Remaining operational risks

- The Express API is one Function and must stay within Vercel's Function size limit. The 225 MiB estimated-compressed budget leaves headroom below the platform limit.
- In-memory rate limiting is per warm Function instance. Add Vercel Firewall or a distributed store before public abuse is a concern.
- Supavisor transaction mode does not preserve session state, temporary tables, or `LISTEN/NOTIFY`; current handlers do not rely on those features.
- Load-test the two-connection pool against the selected Supabase and Vercel plans before significant traffic.
- Rotate any database password that has appeared in conversation history before production deployment.
