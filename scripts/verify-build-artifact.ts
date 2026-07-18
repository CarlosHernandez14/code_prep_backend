import { access, readFile, readdir, stat } from "node:fs/promises";
import { basename, extname, join, relative, resolve, sep } from "node:path";

interface JsonRecord {
  [key: string]: unknown;
}

const rootDirectory = resolve(import.meta.dirname, "..");
const distDirectory = join(rootDirectory, "dist");
const requiredFiles = [
  "index.js",
  "dist/app.js",
  "dist/index.js",
  "dist/main.js",
  "dist/config/env.js",
  "dist/infrastructure/database/prisma.js",
  "dist/generated/prisma/client.js",
  "dist/generated/prisma/internal/class.js",
  "node_modules/@prisma/client/runtime/query_compiler_fast_bg.postgresql.mjs",
  "node_modules/@prisma/client/runtime/query_compiler_fast_bg.postgresql.wasm-base64.mjs",
] as const;
const prismaRuntimeMarkers = [
  "@prisma/client/runtime/query_compiler_fast_bg.postgresql.mjs",
  "@prisma/client/runtime/query_compiler_fast_bg.postgresql.wasm-base64.mjs",
] as const;
const vercelIncludeFiles =
  "{dist/**,node_modules/@prisma/client/runtime/query_compiler_fast_bg.postgresql.mjs,node_modules/@prisma/client/runtime/query_compiler_fast_bg.postgresql.wasm-base64.mjs}";

function asJsonRecord(value: unknown, label: string): JsonRecord {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new Error(`${label} must contain a JSON object`);
  }
  return value as JsonRecord;
}

async function readJsonRecord(path: string, label: string): Promise<JsonRecord> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(await readFile(path, "utf8"));
  } catch (error) {
    throw new Error(`${label} is missing or invalid`, { cause: error });
  }
  return asJsonRecord(parsed, label);
}

async function assertExists(relativePath: string): Promise<string> {
  const absolutePath = join(rootDirectory, relativePath);
  try {
    await access(absolutePath);
  } catch (error) {
    throw new Error(`[verify:artifact] missing required file: ${relativePath}`, { cause: error });
  }
  return absolutePath;
}

async function collectFiles(directory: string): Promise<string[]> {
  const files: string[] = [];
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) {
      files.push(...(await collectFiles(path)));
    } else if (entry.isFile()) {
      files.push(path);
    }
  }
  return files;
}

for (const relativePath of requiredFiles) {
  await assertExists(relativePath);
}

const files = await collectFiles(distDirectory);
const typescriptFiles = files.filter((file) => [".ts", ".mts", ".cts"].includes(extname(file)));
if (typescriptFiles.length > 0) {
  throw new Error(
    `[verify:artifact] TypeScript sources leaked into dist: ${typescriptFiles.map((file) => relative(rootDirectory, file)).join(", ")}`,
  );
}

const staleTypeScriptImport = /(?:from\s+|import\()\s*["'][^"']+\.(?:ts|mts|cts)["']/u;
for (const file of files.filter((candidate) => [".js", ".mjs", ".cjs"].includes(extname(candidate)))) {
  const contents = await readFile(file, "utf8");
  if (staleTypeScriptImport.test(contents)) {
    throw new Error(
      `[verify:artifact] emitted JavaScript still imports a TypeScript path: ${relative(rootDirectory, file)}`,
    );
  }
}

const entrypoint = await readFile(join(rootDirectory, "index.js"), "utf8");
if (!entrypoint.includes('import "express"') || !entrypoint.includes('from "./dist/app.js"')) {
  throw new Error("[verify:artifact] index.js must directly import Express and the compiled app");
}
if (!entrypoint.includes("export default app")) {
  throw new Error("[verify:artifact] index.js must default-export the compiled Express app");
}

const generatedPrismaClass = await readFile(
  join(distDirectory, "generated/prisma/internal/class.js"),
  "utf8",
);
for (const marker of prismaRuntimeMarkers) {
  if (!generatedPrismaClass.includes(marker)) {
    throw new Error(`[verify:artifact] generated Prisma client is missing runtime import: ${marker}`);
  }
}

const vercelConfig = await readJsonRecord(
  join(rootDirectory, "vercel.json"),
  "vercel.json",
);
if ("builds" in vercelConfig || "routes" in vercelConfig || "rewrites" in vercelConfig) {
  throw new Error("[verify:artifact] vercel.json must not use legacy builds/routes or catch-all rewrites");
}
const functions = asJsonRecord(vercelConfig.functions, "vercel.json functions");
const functionConfig = asJsonRecord(functions["index.js"], "vercel.json functions.index.js");
if (functionConfig.includeFiles !== vercelIncludeFiles || functionConfig.maxDuration !== 60) {
  throw new Error(
    "[verify:artifact] vercel.json must include dist/** and Prisma's PostgreSQL query compiler for the index.js Function",
  );
}

let artifactBytes = 0;
for (const file of files) {
  artifactBytes += (await stat(file)).size;
}
const sourceMaps = files.filter((file) => file.endsWith(".js.map")).length;
const generatedPrismaPrefix = `${join("generated", "prisma")}${sep}`;
const generatedPrismaFiles = files.filter((file) =>
  relative(distDirectory, file).startsWith(generatedPrismaPrefix),
).length;

process.stdout.write("[verify:artifact] compiled Vercel artifact is complete\n");
process.stdout.write(
  `${JSON.stringify(
    {
      entrypoint: basename(join(rootDirectory, "index.js")),
      files: files.length,
      sourceMaps,
      generatedPrismaFiles,
      artifactBytes,
    },
    null,
    2,
  )}\n`,
);
