import type { ErrorRequestHandler } from "express";
import { ZodError } from "zod";

import { env } from "../config/env.ts";
import { ApiError } from "../shared/errors/api-error.ts";

function hasPrismaCode(error: unknown): error is { code: string; meta?: unknown } {
  return typeof error === "object" && error !== null && "code" in error && typeof error.code === "string";
}

export const errorHandler: ErrorRequestHandler = (error: unknown, request, response, _next) => {
  if (error instanceof ZodError) {
    request.log.warn(
      {
        event: "http.request.rejected",
        requestId: request.requestId,
        statusCode: 400,
        errorCode: "VALIDATION_ERROR",
        validationIssues: error.issues.map((issue) => ({
          code: issue.code,
          path: issue.path,
          message: issue.message,
        })),
      },
      "Request validation failed",
    );
    response.status(400).json({
      error: {
        code: "VALIDATION_ERROR",
        message: "The request is invalid",
        details: error.flatten(),
        requestId: request.requestId,
      },
    });
    return;
  }

  if (error instanceof ApiError) {
    const logContext = {
      event: "http.request.rejected",
      requestId: request.requestId,
      statusCode: error.statusCode,
      errorCode: error.code,
    };
    if (error.statusCode >= 500) {
      request.log.error(logContext, "Request failed with an application error");
    } else {
      request.log.warn(logContext, "Request rejected");
    }
    response.status(error.statusCode).json({
      error: {
        code: error.code,
        message: error.message,
        ...(error.details === undefined ? {} : { details: error.details }),
        requestId: request.requestId,
      },
    });
    return;
  }

  if (hasPrismaCode(error) && error.code === "P2002") {
    request.log.warn(
      {
        event: "http.request.rejected",
        requestId: request.requestId,
        statusCode: 409,
        errorCode: "UNIQUE_CONSTRAINT",
      },
      "Request conflicted with an existing record",
    );
    response.status(409).json({
      error: {
        code: "UNIQUE_CONSTRAINT",
        message: "A record with the same unique fields already exists",
        requestId: request.requestId,
      },
    });
    return;
  }

  request.log.error(
    {
      event: "http.request.unhandled_error",
      err: error,
      requestId: request.requestId,
      statusCode: 500,
      errorCode: "INTERNAL_ERROR",
    },
    "Unhandled request error",
  );
  response.status(500).json({
    error: {
      code: "INTERNAL_ERROR",
      message: "An unexpected error occurred",
      ...(env.NODE_ENV === "development" && error instanceof Error ? { details: error.message } : {}),
      requestId: request.requestId,
    },
  });
};
