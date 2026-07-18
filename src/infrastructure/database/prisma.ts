import { PrismaPg } from "@prisma/adapter-pg";
import { attachDatabasePool } from "@vercel/functions/db-connections";
import { Pool } from "pg";

import { env } from "../../config/env.ts";
import { PrismaClient } from "../../generated/prisma/client.ts";
import { logger } from "../logging/logger.ts";

const fallbackTestUrl = "postgresql://codeprep:codeprep@127.0.0.1:5432/codeprep";

export const databasePool = new Pool({
  connectionString: env.DATABASE_URL ?? fallbackTestUrl,
  max: 2,
  connectionTimeoutMillis: 5_000,
  idleTimeoutMillis: 10_000,
  allowExitOnIdle: env.NODE_ENV === "test",
});

databasePool.on("error", (error) => {
  logger.error({ event: "database.pool.error", err: error }, "Unexpected idle database connection error");
});

if (env.VERCEL === "1") {
  attachDatabasePool(databasePool);
}

export const prisma = new PrismaClient({
  adapter: new PrismaPg(databasePool),
});
