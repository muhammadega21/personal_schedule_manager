import cors from "cors";
import express, { NextFunction, Request, Response } from "express";
import helmet from "helmet";
import session from "express-session";
import { env } from "./config/env.js";
import { DatabaseSessionStore } from "./lib/session-store.js";
import { authRouter } from "./routes/auth.js";
import { meRouter } from "./routes/me.js";
import { preferencesRouter } from "./routes/preferences.js";
import { adminUsersRouter } from "./modules/admin/users.router.js";
import { categoriesRouter } from "./modules/categories/categories.router.js";
import { tasksRouter } from "./modules/tasks/tasks.router.js";
import { scheduleTemplatesRouter } from "./modules/schedule-templates/schedule-templates.router.js";
import { schedulesRouter, schedulingRouter } from "./modules/scheduling/scheduling.router.js";
import { aiActivityRouter } from "./modules/ai-activity/ai-activity.router.js";
import { reschedulerRouter } from "./modules/rescheduler/rescheduler.router.js";
import { trackingRouter } from "./modules/tracking/tracking.router.js";
import { remindersRouter } from "./modules/reminders/reminders.router.js";
import { AppError, sendError } from "./shared/errors.js";

export const app = express();

app.use(cors({ origin: env.FRONTEND_ORIGIN, credentials: true }));
app.use(helmet());
app.use(express.json({ limit: "1mb" }));
app.use(
  session({
    name: "psm.sid",
    secret: env.SESSION_SECRET,
    resave: false,
    saveUninitialized: false,
    store: new DatabaseSessionStore(),
    cookie: {
      httpOnly: true,
      secure: env.NODE_ENV === "production",
      sameSite: "strict",
      maxAge: 24 * 60 * 60 * 1000
    }
  })
);

app.use((request, response, next) => {
  if (["GET", "HEAD", "OPTIONS"].includes(request.method)) {
    next();
    return;
  }

  const origin = request.get("origin");
  if (origin && origin !== env.FRONTEND_ORIGIN) {
    response.status(403).json({
      success: false,
      error: { code: "FORBIDDEN_ORIGIN", message: "Origin permintaan tidak diizinkan.", details: [] }
    });
    return;
  }
  next();
});

app.get("/api/health", (_request, response) => {
  response.json({
    data: {
      status: "ok",
      service: "personal-schedule-manager-api",
      mode: "personal"
    },
    meta: null
  });
});

app.use("/api/me", meRouter);
app.use("/api/auth", authRouter);
app.use("/api/admin/users", adminUsersRouter);
app.use("/api/preferences", preferencesRouter);
app.use("/api/categories", categoriesRouter);
app.use("/api/tasks", tasksRouter);
app.use("/api/schedule-templates", scheduleTemplatesRouter);
app.use("/api/schedules", schedulesRouter);
app.use("/api/scheduling", schedulingRouter);
app.use("/api/ai", aiActivityRouter);
app.use("/api/rescheduler", reschedulerRouter);
app.use("/api/tracking", trackingRouter);
app.use("/api/reminders", remindersRouter);

app.use((error: unknown, _request: Request, response: Response, _next: NextFunction) => {
  void _next;
  if (error instanceof AppError) {
    sendError(response, error.statusCode, error.code, error.message, error.details);
    return;
  }

  sendError(response, 500, "INTERNAL_ERROR", "Terjadi kesalahan pada server.", []);
  void error;
});
