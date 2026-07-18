import type { Request, Response } from "express";

import { ApiError } from "../../shared/errors/api-error.ts";
import { sendData } from "../../shared/http/response.ts";
import { reviewChangesQuerySchema, reviewSyncSchema, studySettingsSchema } from "./study.schemas.ts";
import { StudyService } from "./study.service.ts";

function authenticatedUserId(request: Request): string {
  if (!request.auth) {
    throw ApiError.unauthorized();
  }
  return request.auth.userId;
}

export class StudyController {
  constructor(private readonly service = new StudyService()) {}

  profile = async (request: Request, response: Response): Promise<void> => {
    sendData(response, await this.service.profile(authenticatedUserId(request)));
  };

  updateSettings = async (request: Request, response: Response): Promise<void> => {
    const body = studySettingsSchema.parse(request.body);
    sendData(response, await this.service.updateSettings(authenticatedUserId(request), body));
  };

  syncReviews = async (request: Request, response: Response): Promise<void> => {
    const body = reviewSyncSchema.parse(request.body);
    sendData(response, await this.service.syncReviews(authenticatedUserId(request), body.events));
  };

  reviewChanges = async (request: Request, response: Response): Promise<void> => {
    const query = reviewChangesQuerySchema.parse(request.query);
    sendData(
      response,
      await this.service.reviewChanges(authenticatedUserId(request), query.cursor, query.limit),
    );
  };
}
