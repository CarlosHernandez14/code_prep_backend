import { resolve } from "node:path";

import { verifyVercelOutput } from "./lib/vercel-output.ts";

const outputDirectory = resolve(process.argv[2] ?? ".vercel/output");

try {
  const summary = await verifyVercelOutput(outputDirectory);
  process.stdout.write(`[vercel-output] ${JSON.stringify(summary, null, 2)}\n`);
} catch (error) {
  const message = error instanceof Error ? error.message : String(error);
  process.stderr.write(`[vercel-output] Verification failed: ${message}\n`);
  process.exitCode = 1;
}
