import { Router } from "express";
import { z } from "zod";
import { prisma } from "../../lib/prisma.js";
import { requireAuth } from "../../middleware/auth.js";
import { AppError, asyncHandler } from "../../shared/errors.js";
import { getInAppReminders, processDueReminders } from "./reminder.service.js";

export const remindersRouter = Router();
remindersRouter.use(requireAuth);

const subscribeSchema = z.object({
  endpoint: z.string().url("Endpoint push tidak valid."),
  p256dh: z.string().min(1, "Kunci p256dh wajib diisi."),
  auth: z.string().min(1, "Kunci auth wajib diisi.")
});

const unsubscribeSchema = z.object({
  endpoint: z.string().min(1, "Endpoint push wajib diisi.")
});

remindersRouter.get(
  "/in-app",
  asyncHandler(async (request, response) => {
    response.json({
      data: await getInAppReminders(request.userId!),
      meta: null
    });
  })
);

remindersRouter.post(
  "/subscribe",
  asyncHandler(async (request, response) => {
    const parsed = subscribeSchema.safeParse(request.body);
    if (!parsed.success) {
      throw new AppError(
        400,
        "VALIDATION_ERROR",
        "Subscription push tidak valid.",
        parsed.error.flatten()
      );
    }
    const { endpoint, p256dh, auth } = parsed.data;
    await prisma.notificationSubscription.upsert({
      where: { endpoint },
      update: { userId: request.userId!, p256dh, auth },
      create: { userId: request.userId!, endpoint, p256dh, auth }
    });
    response.status(201).json({ data: { subscribed: true }, meta: null });
  })
);

remindersRouter.post(
  "/unsubscribe",
  asyncHandler(async (request, response) => {
    const parsed = unsubscribeSchema.safeParse(request.body);
    if (!parsed.success) {
      throw new AppError(
        400,
        "VALIDATION_ERROR",
        "Endpoint push tidak valid.",
        parsed.error.flatten()
      );
    }
    await prisma.notificationSubscription.deleteMany({
      where: { userId: request.userId!, endpoint: parsed.data.endpoint }
    });
    response.json({ data: { subscribed: false }, meta: null });
  })
);

remindersRouter.post(
  "/process",
  asyncHandler(async (_request, response) => {
    response.json({ data: { processed: await processDueReminders() }, meta: null });
  })
);
