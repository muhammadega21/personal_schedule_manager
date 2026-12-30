import cors from "cors";
import express, { NextFunction, Request, Response } from "express";
import { env } from "./config/env.js";

export const app = express();

app.use(cors({ origin: env.FRONTEND_ORIGIN, credentials: true }));
app.use(express.json({ limit: "1mb" }));

app.get("/api/health", (_request, response) => {
  response.json({
    data: {
      status: "ok",
      service: "personal-schedule-manager-api"
    },
    meta: null
  });
});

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
