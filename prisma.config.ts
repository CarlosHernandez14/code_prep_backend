import "dotenv/config";

import { defineConfig } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts",
  },
  datasource: {
    // Migrations use DIRECT_URL. DATABASE_URL is a generation-only fallback for Vercel builds.
    url: process.env.DIRECT_URL ?? process.env.DATABASE_URL ?? "",
  },
});
