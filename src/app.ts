import cors from "cors";
import express, { type Express } from "express";
import { rateLimit } from "express-rate-limit";
import helmet from "helmet";
import type { Logger } from "pino";

import { env } from "./config/env.ts";
import { logger } from "./infrastructure/logging/logger.ts";
import { errorHandler } from "./middleware/error-handler.ts";
import { notFound } from "./middleware/not-found.ts";
import { requestId } from "./middleware/request-id.ts";
import { createRequestLogger } from "./middleware/request-logger.ts";
import { adminContentRouter, contentRouter } from "./modules/content/content.routes.ts";
import { healthRouter } from "./modules/health/health.routes.ts";
import { studyRouter } from "./modules/study/study.routes.ts";
import { ApiError } from "./shared/errors/api-error.ts";
import { sendData } from "./shared/http/response.ts";

function isAllowedOrigin(origin: string | undefined): boolean {
  return origin === undefined || env.corsOrigins.includes("*") || env.corsOrigins.includes(origin);
}

interface CreateAppOptions {
  logger?: Logger;
}

export function createApp(options: CreateAppOptions = {}): Express {
  const app = express();

  app.disable("x-powered-by");
  app.set("trust proxy", 1);
  app.use(requestId);
  app.use(createRequestLogger(options.logger ?? logger));
  app.use(helmet());
  app.use(
    cors({
      origin(origin, callback) {
        callback(isAllowedOrigin(origin) ? null : ApiError.forbidden("This origin is not allowed"), true);
      },
    }),
  );
  app.use(express.json({ limit: "1mb" }));
  app.use(
    rateLimit({
      windowMs: 60_000,
      limit: 300,
      standardHeaders: "draft-8",
      legacyHeaders: false,
    }),
  );

  app.get("/", (_request, response) => {
    sendData(response, {
      name: "CodePrep API",
      version: "v1",
      documentation: "/api/v1",
    });
  });
  app.use("/health", healthRouter);
  app.use("/api/v1/content", contentRouter);
  app.use("/api/v1/admin", adminContentRouter);
  app.use("/api/v1/study", studyRouter);

  app.use(notFound);
  app.use(errorHandler);

  return app;
}

export const app = createApp();

export default app;
