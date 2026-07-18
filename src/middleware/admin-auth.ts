import { timingSafeEqual } from "node:crypto";

import type { NextFunction, Request, Response } from "express";

import { env } from "../config/env.ts";
import { ApiError } from "../shared/errors/api-error.ts";

function secretsMatch(received: string, expected: string): boolean {
  const receivedBuffer = Buffer.from(received);
  const expectedBuffer = Buffer.from(expected);
  return receivedBuffer.length === expectedBuffer.length && timingSafeEqual(receivedBuffer, expectedBuffer);
}

export function requireAdmin(request: Request, _response: Response, next: NextFunction): void {
  if (!env.ADMIN_API_KEY) {
    next(ApiError.unavailable("Admin API authentication is not configured"));
    return;
  }

  const receivedKey = request.header("x-admin-api-key");
  if (!receivedKey || !secretsMatch(receivedKey, env.ADMIN_API_KEY)) {
    next(ApiError.forbidden("The admin API key is invalid"));
    return;
  }

  next();
}
