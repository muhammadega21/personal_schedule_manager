import { NextFunction, Request, Response } from "express";

export function requireAuth(request: Request, response: Response, next: NextFunction) {
  if (!request.session.userId) {
    response.status(401).json({
      success: false,
      error: {
        code: "UNAUTHENTICATED",
        message: "Sesi tidak valid.",
        details: []
      }
    });
    return;
  }

  next();
}
