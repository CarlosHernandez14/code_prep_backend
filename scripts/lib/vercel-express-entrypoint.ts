import { readFile } from "node:fs/promises";
import { join } from "node:path";

const entrypointBasenames = [
  "app",
  "index",
  "server",
  "src/app",
  "src/index",
  "src/server",
] as const;
const entrypointExtensions = ["js", "cjs", "mjs", "ts", "cts", "mts"] as const;
const expressImportPattern =
  /(?:from|require|import)\s*(?:\(\s*)?["']express["']\s*(?:\))?/u;

async function readEntrypoint(path: string): Promise<string | undefined> {
  try {
    return await readFile(path, "utf8");
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") {
      return undefined;
    }
    throw error;
  }
}

export async function detectVercelExpressEntrypoint(projectRoot: string): Promise<string> {
  const recognizedFiles: string[] = [];

  for (const basename of entrypointBasenames) {
    for (const extension of entrypointExtensions) {
      const relativePath = `${basename}.${extension}`;
      const contents = await readEntrypoint(join(projectRoot, relativePath));
      if (contents === undefined) {
        continue;
      }

      recognizedFiles.push(relativePath);
      if (expressImportPattern.test(contents)) {
        return relativePath;
      }
    }
  }

  const detail =
    recognizedFiles.length === 0
      ? "no recognized app, index, or server file exists"
      : `none of these recognized files imports Express: ${recognizedFiles.join(", ")}`;
  throw new Error(`Vercel could not detect an Express entrypoint: ${detail}`);
}
