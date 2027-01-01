import { Router } from "express";
import { requireAuth } from "../middleware/auth.js";
import { prisma } from "../lib/prisma.js";

export const meRouter = Router();

meRouter.get("/", requireAuth, async (request, response) => {
  const user = await prisma.user.findUnique({
    where: { id: request.userId },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      status: true,
      preferences: true
    }
  });

  if (!user) {
    response.status(404).json({
      success: false,
      error: { code: "NOT_FOUND", message: "Pengguna tidak ditemukan.", details: [] }
    });
    return;
  }

  response.json({ data: user, meta: null });
});
