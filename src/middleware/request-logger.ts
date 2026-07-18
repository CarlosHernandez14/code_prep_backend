import type { IncomingMessage, ServerResponse } from "node:http";

import type { Request } from "express";
import type { Logger } from "pino";
import pinoHttp from "pino-http";

import { logger } from "../infrastructure/logging/logger.ts";

const safeQueryParameters = new Set(["certification", "cursor", "limit"]);

function safeOriginalUrl(request: IncomingMessage): string {
  const originalUrl = (request as Request).originalUrl || request.url || "";
  try {
    const parsedUrl = new URL(originalUrl, "http://codeprep.local");
    for (const parameter of parsedUrl.searchParams.keys()) {
      if (!safeQueryParameters.has(parameter)) {
        parsedUrl.searchParams.set(parameter, "[Redacted]");
      }
    }
    return `${parsedUrl.pathname}${parsedUrl.search}`;
  } catch {
    return originalUrl.split("?", 1)[0] ?? "";
  }
}

export function createRequestLogger(parentLogger: Logger = logger) {
  return pinoHttp({
    logger: parentLogger,
    genReqId(request) {
      return (request as Request).requestId;
    },
    customProps(request) {
      return {
        event: "http.request",
        requestId: (request as Request).requestId,
      };
    },
    customReceivedMessage(request) {
      return `${request.method ?? "UNKNOWN"} ${safeOriginalUrl(request)} started`;
    },
    customSuccessMessage(request, response) {
      return `${request.method ?? "UNKNOWN"} ${safeOriginalUrl(request)} completed with ${response.statusCode}`;
    },
    customErrorMessage(request, response) {
      return `${request.method ?? "UNKNOWN"} ${safeOriginalUrl(request)} failed with ${response.statusCode}`;
    },
    customLogLevel(_request, response, error) {
      if (error !== undefined || response.statusCode >= 500) return "error";
      if (response.statusCode >= 400) return "warn";
      return "info";
    },
    wrapSerializers: false,
    serializers: {
      req(request: IncomingMessage) {
        return {
          id: (request as Request).requestId,
          method: request.method,
          url: safeOriginalUrl(request),
          remoteAddress: request.socket.remoteAddress,
          userAgent: request.headers["user-agent"],
        };
      },
      res(response: ServerResponse) {
        return { statusCode: response.statusCode };
      },
    },
  });
}
