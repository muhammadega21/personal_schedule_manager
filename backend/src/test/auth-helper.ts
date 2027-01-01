import crypto from "node:crypto";
import request from "supertest";
import { app } from "../app.js";

export async function createAuthenticatedAgent() {
  const agent = request.agent(app);
  const runTag = crypto.randomBytes(8).toString("hex");
  const response = await agent.post("/api/auth/register").send({
    name: `Test User ${runTag}`,
    email: `test-${runTag}@example.com`,
    password: "TestPassword123!"
  });
  if (response.status !== 201) {
    throw new Error(`Failed to create test auth session: ${response.status}`);
  }
  return {
    agent,
    userId: response.body.data.id as string
  };
}
