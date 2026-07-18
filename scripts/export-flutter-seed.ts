import { readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";

import {
  java21Questions,
  validateSeedBank,
} from "../prisma/seed-data/java21/index.ts";
import { toBundledSeedDocument } from "../prisma/seed-data/java21/snapshot.ts";

const target = resolve(
  import.meta.dirname,
  "../../codeprep/assets/seed/java21_questions.json",
);
validateSeedBank(java21Questions);
const document = toBundledSeedDocument(java21Questions);
const expected = `${JSON.stringify(document, null, 2)}\n`;

if (process.argv.includes("--check")) {
  const actual = await readFile(target, "utf8");
  if (actual !== expected) {
    throw new Error(
      "The bundled Flutter question asset is stale. Run npm run seed:export-flutter.",
    );
  }
  process.stdout.write(
    `Verified ${document.questions.length} bundled Flutter questions in ${target}\n`,
  );
} else {
  await writeFile(target, expected, "utf8");
  process.stdout.write(
    `Exported ${document.questions.length} bundled Flutter questions to ${target}\n`,
  );
}
