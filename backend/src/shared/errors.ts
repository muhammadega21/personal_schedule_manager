import { NextFunction, Request, RequestHandler, Response } from "express";

export class AppError extends Error {
  constructor(
    public readonly statusCode: number,
    public readonly code: string,
    message: string,
    public readonly details: unknown = []
  ) {
    super(message);
    this.name = "AppError";
  }
}

export function sendError(
  response: Response,
  statusCode: number,
  code: string,
  message: string,
  details: unknown = []
): void {
  response.status(statusCode).json({
    success: false,
    error: {
      code,
      message,
      details
    }
  });
}

export function asyncHandler(
  handler: (request: Request, response: Response, next: NextFunction) => Promise<void>
): RequestHandler {
  return (request, response, next) => {
    handler(request, response, next).catch(next);
  };
}

