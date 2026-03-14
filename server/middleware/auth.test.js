"use strict";

// Use a fixed secret and permissive mode for these tests.
const prevEnv = {
  JWT_SECRET: process.env.JWT_SECRET,
  ACCESS_CONTROL_MODE: process.env.ACCESS_CONTROL_MODE,
};
process.env.JWT_SECRET = "test-secret";
process.env.ACCESS_CONTROL_MODE = "permissive";

const { test, describe, after } = require("node:test");
const assert = require("node:assert/strict");
const request = require("supertest");
const { generateToken } = require("../lib/jwt");
const { app } = require("../app");

function bearerFor(user_id) {
  const token = generateToken({
    user_id,
    username: `user${user_id}`,
    email: `user${user_id}@example.com`,
  });
  return `Bearer ${token}`;
}

describe("JWT auth middleware", () => {
  after(() => {
    // restore env
    if (prevEnv.JWT_SECRET === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = prevEnv.JWT_SECRET;

    if (prevEnv.ACCESS_CONTROL_MODE === undefined) delete process.env.ACCESS_CONTROL_MODE;
    else process.env.ACCESS_CONTROL_MODE = prevEnv.ACCESS_CONTROL_MODE;
  });

  test("protected route rejects missing token", async () => {
    const res = await request(app).get("/api/users/123/balance");
    assert.equal(res.status, 401);
    assert.match(res.body.error || String(res.text), /auth/i);
  });

  test("protected route rejects mismatched user", async () => {
    const res = await request(app)
      .get("/api/users/2/balance")
      .set("Authorization", bearerFor(1));
    assert.equal(res.status, 403);
  });

  test("authenticated user can hit notifications", async () => {
    const res = await request(app)
      .get("/api/notifications?user_id=1")
      .set("Authorization", bearerFor(1));
    assert.ok([200, 400, 404].includes(res.status));
    assert.notEqual(res.status, 401);
    assert.notEqual(res.status, 403);
  });
});
