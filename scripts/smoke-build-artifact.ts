import { once } from "node:events";
import { IncomingMessage, Server, ServerResponse } from "node:http";
import { join, resolve } from "node:path";
import { Duplex } from "node:stream";
import { pathToFileURL } from "node:url";

process.env.NODE_ENV ??= "test";
process.env.PORT ??= "3000";
process.env.DATABASE_URL ??= "postgresql://codeprep:codeprep@127.0.0.1:5432/codeprep_test";
process.env.SUPABASE_URL ??= "https://codeprep-test.supabase.co";
process.env.ADMIN_API_KEY ??= "test-only-admin-key-with-at-least-32-characters";
process.env.CORS_ORIGINS ??= "";
process.env.LOG_LEVEL ??= "silent";
process.env.LOG_PRETTY ??= "false";

type ListenMethod = (...arguments_: unknown[]) => Server;
type ExpressHandler = (request: IncomingMessage, response: ServerResponse) => void;

interface InvocationOptions {
  method?: string;
  url: string;
  headers?: Record<string, string>;
}

interface SmokeResponse {
  status: number;
  body: unknown;
}

interface DatabaseModule {
  databasePool: {
    end(): Promise<void>;
  };
}

const rootDirectory = resolve(import.meta.dirname, "..");
const entrypointPath = join(rootDirectory, "index.js");
const databaseModulePath = join(
  rootDirectory,
  "dist/infrastructure/database/prisma.js",
);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function hasDatabasePool(value: unknown): value is DatabaseModule {
  if (!isRecord(value) || !isRecord(value.databasePool)) {
    return false;
  }
  return typeof value.databasePool.end === "function";
}

function nestedString(value: unknown, ...path: string[]): string | undefined {
  let current = value;
  for (const segment of path) {
    if (!isRecord(current)) {
      return undefined;
    }
    current = current[segment];
  }
  return typeof current === "string" ? current : undefined;
}

async function loadHandler(): Promise<ExpressHandler> {
  const serverPrototype = Server.prototype as unknown as { listen: ListenMethod };
  const originalListen = serverPrototype.listen;
  let listenerCalled = false;
  let loadedModule: unknown;

  serverPrototype.listen = function forbiddenListener(): Server {
    listenerCalled = true;
    throw new Error("The Vercel artifact must not open a network listener during import");
  };

  try {
    loadedModule = await import(pathToFileURL(entrypointPath).href);
  } finally {
    serverPrototype.listen = originalListen;
  }

  if (listenerCalled) {
    throw new Error("Importing index.js attempted to open a network listener");
  }
  if (!isRecord(loadedModule) || typeof loadedModule.default !== "function") {
    throw new Error("index.js must default-export the compiled Express application");
  }
  if ("app" in loadedModule && loadedModule.default !== loadedModule.app) {
    throw new Error("The default handler and named app export must reference the same app");
  }
  return loadedModule.default as ExpressHandler;
}

async function invokeInMemory(
  handler: ExpressHandler,
  { method = "GET", url, headers = {} }: InvocationOptions,
): Promise<SmokeResponse> {
  let rawResponse = "";
  const socket = new Duplex({
    read() {},
    write(chunk: Buffer, _encoding, callback) {
      rawResponse += Buffer.isBuffer(chunk) ? chunk.toString("utf8") : String(chunk);
      callback();
    },
  });
  Object.defineProperty(socket, "remoteAddress", { value: "127.0.0.1" });

  try {
    const request = new IncomingMessage(socket as never);
    request.method = method;
    request.url = url;
    request.headers = { host: "codeprep.local", ...headers };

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
    throw new Error("The built handler did not produce a valid HTTP response");
  }
  const headersBlock = rawResponse.slice(0, separatorIndex);
  const statusMatch = /^HTTP\/1\.1\s+(\d{3})/u.exec(headersBlock);
  if (!statusMatch?.[1]) {
    throw new Error("The built handler response did not contain a valid status line");
  }
  const body: unknown = JSON.parse(rawResponse.slice(separatorIndex + 4));
  return { status: Number(statusMatch[1]), body };
}

const handler = await loadHandler();
const loadedDatabaseModule: unknown = await import(pathToFileURL(databaseModulePath).href);
if (!hasDatabasePool(loadedDatabaseModule)) {
  throw new Error("The compiled Prisma module did not export a closeable database pool");
}

try {
  const liveness = await invokeInMemory(handler, { url: "/health/live" });
  const adminAuth = await invokeInMemory(handler, {
    method: "POST",
    url: "/api/v1/admin/questions",
    headers: { "x-admin-api-key": "incorrect" },
  });
  const userAuth = await invokeInMemory(handler, { url: "/api/v1/study/profile" });

  if (liveness.status !== 200 || nestedString(liveness.body, "data", "status") !== "ok") {
    throw new Error(`Expected compiled /health/live to return 200, received ${liveness.status}`);
  }
  if (adminAuth.status !== 403 || nestedString(adminAuth.body, "error", "code") !== "FORBIDDEN") {
    throw new Error(`Expected compiled admin auth to return 403, received ${adminAuth.status}`);
  }
  if (userAuth.status !== 401 || nestedString(userAuth.body, "error", "code") !== "UNAUTHORIZED") {
    throw new Error(`Expected compiled user auth to return 401, received ${userAuth.status}`);
  }

  process.stdout.write(
    `[smoke:artifact] compiled index.js passed: ${JSON.stringify({ liveness, adminAuth, userAuth })}\n`,
  );
} finally {
  await loadedDatabaseModule.databasePool.end();
}
