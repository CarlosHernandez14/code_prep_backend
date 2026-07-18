import type { Request, Response } from "express";

import { sendData } from "../../shared/http/response.ts";
import {
  bootstrapQuerySchema,
  changesQuerySchema,
  createQuestionSchema,
  questionIdParamsSchema,
  replaceQuestionDraftSchema,
} from "./content.schemas.ts";
import { ContentService } from "./content.service.ts";

export class ContentController {
  constructor(private readonly service = new ContentService()) {}

  manifest = async (_request: Request, response: Response): Promise<void> => {
    response.setHeader("cache-control", "public, max-age=0, s-maxage=60, stale-while-revalidate=300");
    sendData(response, await this.service.manifest());
  };

  bootstrap = async (request: Request, response: Response): Promise<void> => {
    const query = bootstrapQuerySchema.parse(request.query);
    response.setHeader("cache-control", "public, max-age=0, s-maxage=60, stale-while-revalidate=300");
    sendData(response, await this.service.bootstrap(query.certification));
  };

  changes = async (request: Request, response: Response): Promise<void> => {
    const query = changesQuerySchema.parse(request.query);
    response.setHeader("cache-control", "public, max-age=0, s-maxage=30, stale-while-revalidate=120");
    sendData(response, await this.service.changes(query.cursor, query.limit));
  };

  createDraft = async (request: Request, response: Response): Promise<void> => {
    const body = createQuestionSchema.parse(request.body);
    sendData(response, await this.service.createDraft(body), 201);
  };

  replaceDraft = async (request: Request, response: Response): Promise<void> => {
    const { questionId } = questionIdParamsSchema.parse(request.params);
    const body = replaceQuestionDraftSchema.parse(request.body);
    sendData(response, await this.service.replaceDraft(questionId, body));
  };

  publish = async (request: Request, response: Response): Promise<void> => {
    const { questionId } = questionIdParamsSchema.parse(request.params);
    sendData(response, await this.service.publish(questionId));
  };

  archive = async (request: Request, response: Response): Promise<void> => {
    const { questionId } = questionIdParamsSchema.parse(request.params);
    sendData(response, await this.service.archive(questionId));
  };
}
