import type { NextFunction, Request, Response } from "express";

import { ApiError } from "../shared/errors/api-error.ts";

export function notFound(request: Request, _response: Response, next: NextFunction): void {
  next(ApiError.notFound(`Route ${request.method} ${request.path} was not found`));
}
