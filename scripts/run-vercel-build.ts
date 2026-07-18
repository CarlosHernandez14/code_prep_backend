import { spawnSync } from "node:child_process";

interface BuildStage {
  label: string;
  script: string;
}

const stages: BuildStage[] = [
  { label: "Prisma schema validation", script: "prisma:validate" },
  { label: "Vercel environment contract", script: "verify:vercel-env" },
  { label: "Strict TypeScript validation", script: "typecheck" },
  { label: "ESLint", script: "lint" },
  { label: "Deploy-safe backend tests", script: "test:deploy" },
  { label: "Compiled production artifact", script: "build" },
  { label: "Production artifact contract", script: "verify:artifact" },
  { label: "Built Vercel handler smoke test", script: "smoke:artifact" },
];

const npmExecutable = process.platform === "win32" ? "npm.cmd" : "npm";
const startedAt = performance.now();

for (const [index, stage] of stages.entries()) {
  process.stdout.write(
    `\n[vercel-build] ${index + 1}/${stages.length} ${stage.label} (${stage.script})\n`,
  );

  const result = spawnSync(npmExecutable, ["run", stage.script], {
    env: process.env,
    stdio: "inherit",
  });

  if (result.error) {
    throw new Error(`Unable to start ${stage.script}`, { cause: result.error });
  }
  if (result.status !== 0) {
    process.stderr.write(
      `\n[vercel-build] ${stage.label} failed with exit code ${String(result.status)}.\n`,
    );
    process.exit(result.status ?? 1);
  }
}

const elapsedSeconds = ((performance.now() - startedAt) / 1_000).toFixed(2);
process.stdout.write(
  `\n[vercel-build] All ${stages.length} deployment gates passed in ${elapsedSeconds}s.\n`,
);
