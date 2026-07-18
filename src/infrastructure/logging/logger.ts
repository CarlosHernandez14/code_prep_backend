import pino, { type DestinationStream, type Logger, type LoggerOptions } from "pino";

import { env } from "../../config/env.ts";

interface CreateLoggerOptions {
  destination?: DestinationStream;
  enabled?: boolean;
  pretty?: boolean;
}

const redactionPaths = [
  "req.headers.authorization",
  "req.headers.cookie",
  "req.headers['x-admin-api-key']",
  "request.headers.authorization",
  "request.headers.cookie",
  "request.headers['x-admin-api-key']",
  "*.password",
  "*.token",
  "*.accessToken",
  "*.refreshToken",
];

export function createLogger(options: CreateLoggerOptions = {}): Logger {
  const enabled = options.enabled ?? (env.LOG_LEVEL !== "silent" && env.NODE_ENV !== "test");
  const pretty = options.pretty ?? env.logPretty;
  const loggerOptions: LoggerOptions = {
    level: env.LOG_LEVEL,
    enabled,
    base: {
      service: "codeprep-api",
      environment: env.NODE_ENV,
    },
    timestamp: pino.stdTimeFunctions.isoTime,
    redact: {
      paths: redactionPaths,
      censor: "[Redacted]",
    },
    ...(pretty && options.destination === undefined
      ? {
          transport: {
            target: "pino-pretty",
            options: {
              colorize: true,
              singleLine: true,
              translateTime: "SYS:standard",
            },
          },
        }
      : {}),
  };

  return options.destination === undefined
    ? pino(loggerOptions)
    : pino(loggerOptions, options.destination);
}

export const logger = createLogger();
