import { once } from "node:events";
import { IncomingMessage, Server, ServerResponse } from "node:http";
import { join, resolve } from "node:path";
import { Duplex } from "node:stream";
import { pathToFileURL } from "node:url";

import { detectVercelExpressEntrypoint } from "./lib/vercel-express-entrypoint.ts";

process.env.NODE_ENV ??= "test";
process.env.LOG_LEVEL ??= "silent";
process.env.LOG_PRETTY ??= "false";

type ListenMethod = (...arguments_: unknown[]) => Server;
type ExpressHandler = (request: IncomingMessage, response: ServerResponse) => void;

interface SmokeResult {
  status: number;
  body: unknown;
}

interface LoadedVercelHandler {
  entrypoint: string;
  handler: ExpressHandler;
  listenerCalled: boolean;
}

async function loadVercelHandler(): Promise<LoadedVercelHandler> {
  const serverPrototype = Server.prototype as unknown as { listen: ListenMethod };
  const originalListen = serverPrototype.listen;
  const projectRoot = resolve(import.meta.dirname, "..");
  const entrypoint = await detectVercelExpressEntrypoint(projectRoot);
  let listenerCalled = false;
  let loadedModule: unknown;

  serverPrototype.listen = function forbiddenListener(): Server {
    listenerCalled = true;
    throw new Error("The Vercel entrypoint must not open a network listener");
  };

  try {
    loadedModule = await import(pathToFileURL(join(projectRoot, entrypoint)).href);
  } finally {
    serverPrototype.listen = originalListen;
  }

  if (typeof loadedModule !== "object" || loadedModule === null) {
    throw new Error(`${entrypoint} did not export a module object`);
  }

  const moduleRecord = loadedModule as Record<string, unknown>;
  if (typeof moduleRecord.default !== "function") {
    throw new Error(`${entrypoint} must default-export the Express application`);
  }
  if ("app" in moduleRecord && moduleRecord.default !== moduleRecord.app) {
    throw new Error("The default Vercel handler and named app export must reference the same app");
  }

  return { entrypoint, handler: moduleRecord.default as ExpressHandler, listenerCalled };
}

async function invokeInMemory(handler: ExpressHandler): Promise<SmokeResult> {
  let rawResponse = "";
  const socket = new Duplex({
    read() {},
    write(chunk, _encoding, callback) {
      rawResponse += Buffer.isBuffer(chunk) ? chunk.toString("utf8") : String(chunk);
      callback();
    },
  });
  Object.defineProperty(socket, "remoteAddress", { value: "127.0.0.1" });

  try {
    const request = new IncomingMessage(socket as never);
    request.method = "GET";
    request.url = "/health/live";
    request.headers = { host: "codeprep.local" };

    const response = new ServerResponse(request);
    response.assignSocket(socket as never);
    const finished = once(response, "finish");
    request.push(null);

    handler(request, response);
    await finished;
  } finally {
    socket.destroy();
  }

  const separatorIndex = rawResponse.indexOf("\r\n\r\n");
  if (separatorIndex < 0) {
    throw new Error("The Vercel handler did not produce a valid HTTP response");
  }

  const headers = rawResponse.slice(0, separatorIndex);
  const statusMatch = /^HTTP\/1\.1\s+(\d{3})/u.exec(headers);
  const status = statusMatch?.[1] ? Number(statusMatch[1]) : undefined;
  if (status === undefined) {
    throw new Error("The Vercel handler response did not contain a valid status line");
  }

  return {
    status,
    body: JSON.parse(rawResponse.slice(separatorIndex + 4)) as unknown,
  };
}

const { entrypoint, handler, listenerCalled } = await loadVercelHandler();
const { databasePool } = await import("../src/infrastructure/database/prisma.ts");

try {
  if (listenerCalled) {
    throw new Error(`Importing ${entrypoint} attempted to open a network listener`);
  }

  const result = await invokeInMemory(handler);
  const expectedBody = { data: { status: "ok", service: "codeprep-api" } };

  if (result.status !== 200) {
    throw new Error(`Expected /health/live to return 200, received ${result.status}`);
  }
  if (JSON.stringify(result.body) !== JSON.stringify(expectedBody)) {
    throw new Error("The /health/live response did not match the deployment contract");
  }

  process.stdout.write(
    `[vercel-handler] ${entrypoint} default export passed without a listener: ${JSON.stringify(result)}\n`,
  );
} finally {
  await databasePool.end();
}
