import { spawnSync } from "node:child_process";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

import { java21Questions, type SeedQuestion } from "../prisma/seed-data/java21/index.ts";

function sourceFiles(question: SeedQuestion): Record<string, string> {
  if (question.verification?.files) return question.verification.files;

  const files: Record<string, string> = {};
  for (const block of question.content.stem) {
    if (block.type !== "code") continue;
    if (!block.fileName) {
      throw new Error(`${question.slug} has verification metadata but a code block has no file name`);
    }
    files[block.fileName] = block.source;
  }
  return files;
}

function normalized(value: string): string {
  return value.replaceAll("\r\n", "\n").trimEnd();
}

async function verifyQuestion(question: SeedQuestion): Promise<void> {
  const verification = question.verification;
  if (!verification) return;

  const directory = await mkdtemp(join(tmpdir(), "codeprep-java21-"));
  try {
    const files = sourceFiles(question);
    if (Object.keys(files).length === 0) {
      throw new Error(`${question.slug} has verification metadata but no Java source files`);
    }
    for (const [fileName, source] of Object.entries(files)) {
      const target = join(directory, fileName);
      await mkdir(dirname(target), { recursive: true });
      await writeFile(target, source, "utf8");
    }

    const outputDirectory = join(directory, "classes");
    await mkdir(outputDirectory, { recursive: true });
    const compile = spawnSync(
      "javac",
      [
        "--release",
        "21",
        "-d",
        outputDirectory,
        ...(verification.javacArgs ?? []),
        ...Object.keys(files),
      ],
      {
        cwd: directory,
        encoding: "utf8",
        timeout: 15_000,
      },
    );

    if (compile.error) {
      throw new Error(`${question.slug} could not run javac: ${compile.error.message}`);
    }
    if (compile.status === null || compile.signal !== null) {
      throw new Error(
        `${question.slug} javac did not complete normally${compile.signal ? ` (${compile.signal})` : ""}`,
      );
    }

    if (verification.outcome === "COMPILE_ERROR") {
      if (compile.status === 0) {
        throw new Error(`${question.slug} was expected to fail compilation but javac accepted it`);
      }
      return;
    }
    if (compile.status !== 0) {
      throw new Error(
        `${question.slug} failed javac verification:\n${compile.stderr || compile.stdout}`,
      );
    }
    if (verification.outcome === "COMPILES") return;

    if (!verification.mainClass || verification.expectedOutput === undefined) {
      throw new Error(`${question.slug} RUNS verification requires mainClass and expectedOutput`);
    }
    const run = spawnSync(
      "java",
      [
        "-cp",
        outputDirectory,
        ...(verification.javaArgs ?? []),
        verification.mainClass,
      ],
      {
        cwd: directory,
        encoding: "utf8",
        timeout: 15_000,
      },
    );
    if (run.error) {
      throw new Error(`${question.slug} could not run java: ${run.error.message}`);
    }
    if (run.status === null || run.signal !== null) {
      throw new Error(
        `${question.slug} java did not complete normally${run.signal ? ` (${run.signal})` : ""}`,
      );
    }
    if (run.status !== 0) {
      throw new Error(
        `${question.slug} failed runtime verification:\n${run.stderr || run.stdout}`,
      );
    }
    if (normalized(run.stdout) !== normalized(verification.expectedOutput)) {
      throw new Error(
        `${question.slug} output mismatch.\nExpected:\n${verification.expectedOutput}\nActual:\n${run.stdout}`,
      );
    }
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}

let verified = 0;
for (const question of java21Questions) {
  if (!question.verification) continue;
  await verifyQuestion(question);
  verified += 1;
  process.stdout.write(`✓ ${question.slug}\n`);
}
process.stdout.write(`Verified ${verified} Java 21 seed questions with javac 21.\n`);
