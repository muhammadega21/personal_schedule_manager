import { NextFunction, Request, Response } from "express";
import { prisma } from "../lib/prisma.js";
import { AppError } from "../shared/errors.js";

export async function requireAuth(
  request: Request,
  _response: Response,
  next: NextFunction
): Promise<void> {
  const userId = request.session?.userId;
  if (!userId) {
    next(new AppError(401, "UNAUTHORIZED", "Autentikasi diperlukan."));
    return;
  }

  const user = await prisma.user.findUnique({ where: { id: userId }, select: { id: true } });
  if (!user) {
    request.session.destroy(() => undefined);
    next(new AppError(401, "UNAUTHORIZED", "Sesi tidak valid."));
    return;
  }

  request.userId = user.id;
  next();
}
