import crypto from "node:crypto";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { app } from "../app.js";
import { prisma } from "../lib/prisma.js";

const runTag = crypto.randomBytes(6).toString("hex");
const email = `auth-test-${runTag}@example.com`;
const password = "StrongPassword123!";
let userId = "";

beforeAll(async () => {
  const reg = await request(app).post("/api/auth/register").send({
    name: "Aulia Rahman",
    email,
    password
  });
  expect(reg.status).toBe(201);
  userId = reg.body.data.id;
});

afterAll(async () => {
  if (userId) {
    await prisma.user.deleteMany({ where: { id: userId } });
  }
  await prisma.$disconnect();
});

describe("auth rememberMe, /me, and logout", () => {
  it("returns 401 on /api/me when unauthenticated", async () => {
    const res = await request(app).get("/api/me");
    expect(res.status).toBe(401);
  });

  it("issues a session cookie (no Max-Age/Expires) when rememberMe is false", async () => {
    const res = await request(app).post("/api/auth/login").send({
      email,
      password,
      rememberMe: false
    });
    expect(res.status).toBe(200);
    expect(res.body.meta.rememberMe).toBe(false);
    const setCookie = res.headers["set-cookie"] as unknown as string[] | undefined;
    expect(setCookie?.[0]).toBeDefined();
    expect(setCookie?.[0]).not.toMatch(/Expires=/i);
    expect(setCookie?.[0]).not.toMatch(/Max-Age=/i);
  });

  it("issues a persistent 30-day cookie when rememberMe is true, returns /me, and clears on logout", async () => {
    const agent = request.agent(app);
    const loginRes = await agent.post("/api/auth/login").send({
      email,
      password,
      rememberMe: true
    });
    expect(loginRes.status).toBe(200);
    expect(loginRes.body.meta.rememberMe).toBe(true);
    const setCookie = loginRes.headers["set-cookie"] as unknown as string[] | undefined;
    expect(setCookie?.[0]).toBeDefined();
    expect(setCookie?.[0]).toMatch(/Expires=/i);

    const meRes = await agent.get("/api/me");
    expect(meRes.status).toBe(200);
    expect(meRes.body.data.name).toBe("Aulia Rahman");
    expect(meRes.body.data.preferences.timezone).toBe("Asia/Jakarta");

    const logoutRes = await agent.post("/api/auth/logout");
    expect(logoutRes.status).toBe(200);

    const afterLogout = await agent.get("/api/me");
    expect(afterLogout.status).toBe(401);
  });
});
