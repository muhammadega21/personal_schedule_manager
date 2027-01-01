import crypto from "node:crypto";
import request from "supertest";
import { afterAll, describe, expect, it } from "vitest";
import { app } from "../app.js";
import { prisma } from "../lib/prisma.js";

const runTag = crypto.randomBytes(8).toString("hex");
const email = `auth-${runTag}@example.com`;
const password = "SecurePassword123!";
const userIds: string[] = [];

afterAll(async () => {
  await prisma.session.deleteMany({ where: { userId: { in: userIds } } });
  await prisma.user.deleteMany({ where: { id: { in: userIds } } });
  await prisma.$disconnect();
});

describe("auth security", () => {
  it("registers, rotates the session, authenticates, and logs out", async () => {
    const agent = request.agent(app);

    const register = await agent.post("/api/auth/register").send({
      name: `Auth ${runTag}`,
      email,
      password
    });
    expect(register.status).toBe(201);
    userIds.push(register.body.data.id);

    const me = await agent.get("/api/me");
    expect(me.status).toBe(200);
    expect(me.body.data.email).toBe(email);

    const logout = await agent.post("/api/auth/logout");
    expect(logout.status).toBe(200);
    expect(logout.headers["set-cookie"]?.[0]).toContain("psm.sid=");

    const unauthorized = await agent.get("/api/me");
    expect(unauthorized.status).toBe(401);
  });

  it("rejects invalid credentials and weak passwords", async () => {
    const weak = await request(app).post("/api/auth/register").send({
      name: "Weak Password",
      email: `weak-${runTag}@example.com`,
      password: "too-short"
    });
    expect(weak.status).toBe(400);

    const invalid = await request(app).post("/api/auth/login").send({
      email,
      password: "incorrect-password"
    });
    expect(invalid.status).toBe(401);
  });

  it("rejects unsafe cross-origin requests", async () => {
    const response = await request(app)
      .post("/api/auth/login")
      .set("Origin", "https://attacker.example")
      .send({ email, password });
    expect(response.status).toBe(403);
    expect(response.body.error.code).toBe("FORBIDDEN_ORIGIN");
  });
});
