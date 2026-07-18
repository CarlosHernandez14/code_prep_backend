import { Writable } from "node:stream";

import request from "supertest";
import { describe, expect, it } from "vitest";

import { createApp } from "../src/app.ts";
import { createLogger } from "../src/infrastructure/logging/logger.ts";

const app = createApp();

describe("HTTP surface", () => {
  it("reports process liveness without touching the database", async () => {
    const response = await request(app).get("/health/live").expect(200);
    expect(response.body).toEqual({
      data: { status: "ok", service: "codeprep-api" },
    });
    expect(response.headers["x-request-id"]).toBeTypeOf("string");
  });

  it("returns the consistent error envelope for unknown routes", async () => {
    const response = await request(app).get("/not-a-route").expect(404);
    expect(response.body).toMatchObject({ error: { code: "NOT_FOUND" } });
  });

  it("validates a content cursor before querying the database", async () => {
    const response = await request(app)
      .get("/api/v1/content/changes?cursor=not-a-number")
      .expect(400);
    expect(response.body).toMatchObject({ error: { code: "VALIDATION_ERROR" } });
  });

  it("protects admin routes", async () => {
    const response = await request(app)
      .post("/api/v1/admin/questions")
      .set("x-admin-api-key", "incorrect")
      .send({})
      .expect(403);
    expect(response.body).toMatchObject({ error: { code: "FORBIDDEN" } });
  });

  it("requires a Supabase user token for study sync", async () => {
    const response = await request(app).get("/api/v1/study/profile").expect(401);
    expect(response.body).toMatchObject({ error: { code: "UNAUTHORIZED" } });
  });
});

interface LogCapture {
  app: ReturnType<typeof createApp>;
  records: () => Array<Record<string, unknown>>;
}

function createLogCapture(): LogCapture {
  let output = "";
  const destination = new Writable({
    write(chunk: Buffer, _encoding, callback) {
      output += chunk.toString();
      callback();
    },
  });
  const logger = createLogger({ destination, enabled: true, pretty: false });

  return {
    app: createApp({ logger }),
    records: () =>
      output
        .trim()
        .split("\n")
        .filter(Boolean)
        .map(parseLogRecord),
  };
}

function parseLogRecord(line: string): Record<string, unknown> {
  const parsed: unknown = JSON.parse(line);
  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
    throw new Error("Expected a structured JSON log record");
  }
  return parsed as Record<string, unknown>;
}

describe("HTTP request logging", () => {
  it("logs the lifecycle, timing, status, and correlation ID without secrets", async () => {
    const capture = createLogCapture();
    await request(capture.app)
      .get("/health/live")
      .set("x-request-id", "test-request-123")
      .set("authorization", "Bearer never-log-this")
      .expect(200);

    await new Promise<void>((resolve) => setImmediate(resolve));
    const records = capture.records();

    expect(records).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          level: 30,
          requestId: "test-request-123",
          msg: "GET /health/live started",
        }),
        expect.objectContaining({
          level: 30,
          requestId: "test-request-123",
          msg: "GET /health/live completed with 200",
          res: { statusCode: 200 },
        }),
      ]),
    );
    const completion = records.find(
      (record) => record.msg === "GET /health/live completed with 200",
    );
    expect(completion?.responseTime).toBeTypeOf("number");
    expect(JSON.stringify(records)).not.toContain("never-log-this");
  });

  it("logs validation context and promotes a 4xx completion to warn", async () => {
    const capture = createLogCapture();
    await request(capture.app)
      .get("/api/v1/content/changes?cursor=not-a-number")
      .set("x-request-id", "invalid-cursor-request")
      .expect(400);

    await new Promise<void>((resolve) => setImmediate(resolve));
    const records = capture.records();

    expect(records).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          level: 40,
          event: "http.request.rejected",
          requestId: "invalid-cursor-request",
          statusCode: 400,
          errorCode: "VALIDATION_ERROR",
        }),
        expect.objectContaining({
          level: 40,
          requestId: "invalid-cursor-request",
          msg: "GET /api/v1/content/changes?cursor=not-a-number completed with 400",
        }),
      ]),
    );
  });

  it("redacts non-allowlisted query values", async () => {
    const capture = createLogCapture();
    await request(capture.app)
      .get("/health/live?access_token=never-log-query&cursor=42")
      .expect(200);

    await new Promise<void>((resolve) => setImmediate(resolve));
    const serializedRecords = JSON.stringify(capture.records());

    expect(serializedRecords).not.toContain("never-log-query");
    expect(serializedRecords).toContain("access_token=%5BRedacted%5D&cursor=42");
  });
});
