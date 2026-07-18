import { Router } from "express";

import { requireAdmin } from "../../middleware/admin-auth.ts";
import { ContentController } from "./content.controller.ts";

const controller = new ContentController();

export const contentRouter = Router();
contentRouter.get("/manifest", controller.manifest);
contentRouter.get("/bootstrap", controller.bootstrap);
contentRouter.get("/changes", controller.changes);

export const adminContentRouter = Router();
adminContentRouter.use(requireAdmin);
adminContentRouter.post("/questions", controller.createDraft);
adminContentRouter.patch("/questions/:questionId", controller.replaceDraft);
adminContentRouter.post("/questions/:questionId/publish", controller.publish);
adminContentRouter.post("/questions/:questionId/archive", controller.archive);
