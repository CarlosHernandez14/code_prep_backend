import { Router } from "express";

import { prisma } from "../../infrastructure/database/prisma.ts";
import { sendData } from "../../shared/http/response.ts";

export const healthRouter = Router();

healthRouter.get("/live", (_request, response) => {
  sendData(response, { status: "ok", service: "codeprep-api" });
});

healthRouter.get("/ready", async (_request, response) => {
  await prisma.$queryRaw`SELECT 1`;
  sendData(response, { status: "ready", database: "reachable" });
});
