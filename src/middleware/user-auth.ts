import type { NextFunction, Request, Response } from "express";
import { createRemoteJWKSet, jwtVerify } from "jose";
import { z } from "zod";

import { env } from "../config/env.ts";
import { ApiError } from "../shared/errors/api-error.ts";

const subjectSchema = z.uuid();
const jwks = env.SUPABASE_URL
  ? createRemoteJWKSet(new URL(`${env.SUPABASE_URL}/auth/v1/.well-known/jwks.json`))
  : null;

export async function requireUser(request: Request, _response: Response, next: NextFunction): Promise<void> {
  if (!jwks || !env.SUPABASE_URL) {
    next(ApiError.unavailable("Supabase authentication is not configured"));
    return;
  }

  const authorization = request.header("authorization");
  if (!authorization?.startsWith("Bearer ")) {
    next(ApiError.unauthorized());
    return;
  }

  try {
    const token = authorization.slice("Bearer ".length);
    const { payload } = await jwtVerify(token, jwks, {
      issuer: `${env.SUPABASE_URL}/auth/v1`,
      audience: "authenticated",
    });

    request.auth = { userId: subjectSchema.parse(payload.sub) };
    next();
  } catch {
    next(ApiError.unauthorized("The access token is invalid or expired"));
  }
}
