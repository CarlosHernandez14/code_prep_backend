# Vercel deployment pipeline

## Project summary

- Repository root: the backend directory itself. Set the Vercel **Root Directory** to `.` when this repository is connected directly. Use `backend` only if it later becomes part of a parent monorepo.
- Runtime: Express 5.2, TypeScript ESM, Node.js 22.
- Persistence: Prisma 7.8, PostgreSQL, and the Supabase transaction-mode pooler.
- Deployment shape: one native Vercel Express Function discovered from root `index.js`, which loads the compiled `dist/app.js` application.
- Local-only listener: `src/main.ts` owns `app.listen()` and is not the Vercel entrypoint.

## Chosen deployment strategy

The deployment now follows the same proven shape as the working `bread_store_backend` project: TypeScript is compiled first, a root JavaScript handler imports Express directly, and that handler default-exports the compiled application. Vercel therefore sees an unambiguous native Express entrypoint while the Function executes only production JavaScript. There is no `api/` shim, catch-all rewrite, legacy `builds` entry, or runtime `tsx` dependency. See [Express on Vercel](https://vercel.com/docs/frameworks/backend/express).

`tsconfig.build.json` emits `src/**` to `dist/**` and rewrites relative `.ts` import extensions to `.js`. Prisma Client is generated into `src/generated/prisma` before compilation, so the matching JavaScript client is present under `dist/generated/prisma`. The generated client retains literal imports for Prisma's PostgreSQL query compiler; the artifact verifier checks those imports and their installed runtime files before deployment.

Root `index.js` imports `./dist/app.js`; `src/main.ts` remains the only file that starts a listener. This separation prevents a Serverless Function import from accidentally opening a port.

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
- Function source: root `index.js`, with `dist/**` explicitly included and a 60-second request ceiling.

It contains no `builds`, `routes`, `rewrites`, `outputDirectory`, runtime override, or memory override. One brace glob includes `dist/**` plus the two Prisma 7 PostgreSQL query-compiler files that the generated client loads dynamically. Normal dependency tracing still handles statically imported packages, while these explicit entries remove ambiguity around the WASM-backed runtime. Vercel documents `builds` as legacy and uses source globs under `functions` for Function-specific settings. See [static project configuration](https://vercel.com/docs/project-configuration/vercel-json).

## Build and verification flow

`npm ci --include=dev` first runs `postinstall`, which generates Prisma Client. Vercel then runs `npm run build:vercel`, whose stages are orchestrated by `scripts/run-vercel-build.ts`:

1. validate `prisma/schema.prisma`;
2. validate required Vercel environment variables when `VERCEL=1`;
3. run strict TypeScript validation;
4. run ESLint with zero warnings;
5. run deploy-safe backend tests;
6. clean and compile the production `dist/**` artifact;
7. verify the entrypoint, emitted JavaScript, generated Prisma client, Prisma PostgreSQL runtime imports, and `vercel.json` contract;
8. import root `index.js` while network listeners are forbidden and exercise the compiled handler entirely in memory.

The runtime smoke verifies `/health/live` returns 200, an invalid admin key returns 403, and a missing Supabase bearer token returns 401. It also imports the compiled database module and closes the pool cleanly.

Vitest uses `tests/setup-env.ts` to install deterministic, non-secret test configuration before application modules load. This is why clean GitHub runners now receive the expected authentication responses instead of configuration-related 503 responses; test correctness no longer depends on a developer's ignored `.env` file.

The deploy-safe test set excludes `tests/flutter-seed-export.test.ts`. That contract reads the sibling Flutter repository, which is intentionally unavailable in a standalone backend clone. Use `npm run test:workspace` or `npm run seed:check-flutter` only in the parent workspace where both projects exist.

After a linked `vercel build`, run `npm run verify:vercel-output`. It checks that:

- Build Output API `config.json` is version 3;
- exactly one `*.func` artifact exists;
- `.vc-config.json` selects `nodejs22.x` and its handler exists;
- no `.env*` file was packaged;
- the uncompressed Function size stays under the project's 225 MiB safety budget;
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
| Deploy-safe test suite | `npm run test:deploy` | Passed: 25 tests |
| Compile production JavaScript | `npm run build` | Passed: 90 files emitted to `dist` |
| Artifact structure and Prisma runtime | `npm run verify:artifact` | Passed |
| Compiled root handler/default export | `npm run smoke:artifact` | Passed without opening a listener |
| Synthetic output-verifier contracts | included in `npm run test:deploy` | Passed, including secret-file rejection |
| Complete local deployment gate with no application secrets | `npm run build:vercel` | Passed: all 8 stages |
| Simulated `VERCEL=1` production contract | `npm run build:vercel` with safe test variables | Passed: all 8 stages |
| Real Vercel artifact | `vercel build` | Pending project link and Vercel credentials |

## Local and Preview commands

Run the platform-independent gate first:

```bash
cd /path/to/codeprep-api
npm ci --include=dev
npm run build:vercel
```

The command is repeatable even when `dist/` already exists: ESLint excludes generated output and the production build cleans `dist/` before every compile.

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

- The Express API is one Function and must stay within Vercel's 250 MiB uncompressed Function limit. The verifier enforces a 225 MiB uncompressed budget to retain headroom.
- In-memory rate limiting is per warm Function instance. Add Vercel Firewall or a distributed store before public abuse is a concern.
- Supavisor transaction mode does not preserve session state, temporary tables, or `LISTEN/NOTIFY`; current handlers do not rely on those features.
- Load-test the two-connection pool against the selected Supabase and Vercel plans before significant traffic.
- Rotate any database password that has appeared in conversation history before production deployment.
