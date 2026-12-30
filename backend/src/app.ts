import cors from "cors";
import express, { NextFunction, Request, Response } from "express";
import cookieParser from "cookie-parser";
import session from "express-session";
import helmet from "helmet";
import { env } from "./config/env.js";
import { authRouter } from "./routes/auth.js";
import { meRouter } from "./routes/me.js";
import { preferencesRouter } from "./routes/preferences.js";

export const app = express();

app.use(cors({ origin: env.FRONTEND_ORIGIN, credentials: true }));
app.use(helmet());
app.use(express.json({ limit: "1mb" }));
app.use(cookieParser());
app.use(
  session({
    name: "psm.sid",
    secret: env.SESSION_SECRET,
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      secure: env.NODE_ENV === "production",
      sameSite: env.NODE_ENV === "production" ? "strict" : "lax",
      maxAge: 7 * 24 * 60 * 60 * 1000
    }
  })
);

app.get("/api/health", (_request, response) => {
  response.json({
    data: {
      status: "ok",
      service: "personal-schedule-manager-api"
    },
    meta: null
  });
});

app.use("/api/auth", authRouter);
app.use("/api/me", meRouter);
app.use("/api/preferences", preferencesRouter);

app.use((error: unknown, _request: Request, response: Response, _next: NextFunction) => {
  void _next;
  response.status(500).json({
    success: false,
    error: {
      code: "INTERNAL_ERROR",
      message: "Terjadi kesalahan pada server.",
      details: []
    }
  });
  void error;
});
