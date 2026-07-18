import { Router } from "express";

import { requireUser } from "../../middleware/user-auth.ts";
import { StudyController } from "./study.controller.ts";

const controller = new StudyController();

export const studyRouter = Router();
studyRouter.use(requireUser);
studyRouter.get("/profile", controller.profile);
studyRouter.put("/settings", controller.updateSettings);
studyRouter.post("/reviews/sync", controller.syncReviews);
studyRouter.get("/reviews/changes", controller.reviewChanges);
