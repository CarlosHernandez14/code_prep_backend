import { rm } from "node:fs/promises";
import { resolve } from "node:path";

const distDirectory = resolve(import.meta.dirname, "../dist");
await rm(distDirectory, { force: true, recursive: true });
process.stdout.write(`[build] cleaned ${distDirectory}\n`);
