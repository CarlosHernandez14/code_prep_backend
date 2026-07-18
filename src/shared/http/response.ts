import type { Response } from "express";

export function sendData<T>(response: Response, data: T, statusCode = 200): void {
  response.status(statusCode).json({ data });
}
