"use strict";

// Set strict-mode env before loading the app so accessControl picks it up.
process.env.ACCESS_CONTROL_MODE = "strict";
process.env.WEB_COMPONENT_TOKEN = "web-dev-token";
process.env.ADMIN_COMPONENT_TOKEN = "admin-dev-token";
process.env.PUBLIC_COMPONENT_TOKEN = "public-token";

const { test, describe, before, after } = require("node:test");
const assert = require("node:assert/strict");
const request = require("supertest");
const { generateToken } = require("../lib/jwt");
const { app } = require("../app");

// Helper to create a test JWT token
function createTestJWT(userId = 1, username = "testuser", email = "test@example.com", role = "user") {
  return generateToken({ user_id: userId, username, email, role });
}

const routeMatrix = [
  { path: "/api/health", method: "get" },
  { path: "/api/auctions", method: "get" },
  { path: "/api/bids?auction_id=1", method: "get" },
];

const strictEnv = {
  ACCESS_CONTROL_MODE: "strict",
  WEB_COMPONENT_TOKEN: "web-dev-token",
  ADMIN_COMPONENT_TOKEN: "admin-dev-token",
  PUBLIC_COMPONENT_TOKEN: "public-token",
};

describe("Access control in strict mode", () => {
  before(() => {
    // Redundant but explicit inside suite
    process.env.ACCESS_CONTROL_MODE = strictEnv.ACCESS_CONTROL_MODE;
    process.env.WEB_COMPONENT_TOKEN = strictEnv.WEB_COMPONENT_TOKEN;
    process.env.ADMIN_COMPONENT_TOKEN = strictEnv.ADMIN_COMPONENT_TOKEN;
    process.env.PUBLIC_COMPONENT_TOKEN = strictEnv.PUBLIC_COMPONENT_TOKEN;
  });

  after(() => {
    delete process.env.ACCESS_CONTROL_MODE;
    delete process.env.WEB_COMPONENT_TOKEN;
    delete process.env.ADMIN_COMPONENT_TOKEN;
    delete process.env.PUBLIC_COMPONENT_TOKEN;
  });

  // Test read operations
  for (const { path, method } of routeMatrix) {
    test(`${path} denies anonymous without token`, async () => {
      const res = await request(app)[method](path);
      assert.equal(res.status, 401);
      assert.match(res.body.error || String(res.text), /missing|invalid/i);
    });

    test(`${path} denies invalid token`, async () => {
      const res = await request(app)
        [method](path)
        .set("X-Access-Token", "invalid-token-12345");
      assert.equal(res.status, 401);
      assert.match(res.body.error || String(res.text), /missing|invalid/i);
    });

    test(`${path} allows public token for read scopes`, async () => {
      const res = await request(app)
        [method](path)
        .set("X-Access-Token", strictEnv.PUBLIC_COMPONENT_TOKEN);
      assert.ok([200, 400, 404].includes(res.status));
      assert.notEqual(res.status, 401);
      assert.notEqual(res.status, 403);
    });

    test(`${path} allows web token`, async () => {
      const res = await request(app)
        [method](path)
        .set("X-Access-Token", strictEnv.WEB_COMPONENT_TOKEN);
      assert.ok([200, 400, 404].includes(res.status));
      assert.notEqual(res.status, 401);
      assert.notEqual(res.status, 403);
    });

    test(`${path} allows admin token`, async () => {
      const res = await request(app)
        [method](path)
        .set("X-Access-Token", strictEnv.ADMIN_COMPONENT_TOKEN);
      assert.ok([200, 400, 404].includes(res.status));
      assert.notEqual(res.status, 401);
      assert.notEqual(res.status, 403);
    });
  }

  // Test write operations - scope mismatches
  
  test("POST /api/auctions denies anonymous without component token", async () => {
    const jwtToken = createTestJWT();
    const res = await request(app)
      .post("/api/auctions")
      .set("Authorization", `Bearer ${jwtToken}`)
      .send({ title: "Test", description: "Test", starting_price: 10 });
    // Should fail at access control (missing component token), not auth
    assert.equal(res.status, 401);
    assert.match(res.body.error || String(res.text), /missing|invalid/i);
  });

  test("POST /api/auctions denies public token (lacks write:auctions scope)", async () => {
    const jwtToken = createTestJWT();
    const res = await request(app)
      .post("/api/auctions")
      .set("Authorization", `Bearer ${jwtToken}`)
      .set("X-Access-Token", strictEnv.PUBLIC_COMPONENT_TOKEN)
      .send({ title: "Test", description: "Test", starting_price: 10 });
    assert.equal(res.status, 403);
    assert.match(res.body.error || String(res.text), /lacks required scope/i);
    assert.match(res.body.error || String(res.text), /write:auctions/i);
  });

  test("POST /api/auctions allows web token (has write:auctions scope)", async () => {
    const jwtToken = createTestJWT();
    const res = await request(app)
      .post("/api/auctions")
      .set("Authorization", `Bearer ${jwtToken}`)
      .set("X-Access-Token", strictEnv.WEB_COMPONENT_TOKEN)
      .send({ title: "Test", description: "Test", starting_price: 10 });
    // Should pass access control (may fail on validation, but not 401/403)
    assert.notEqual(res.status, 401);
    assert.notEqual(res.status, 403);
  });

  test("POST /api/auctions allows admin token (has wildcard scope)", async () => {
    const jwtToken = createTestJWT();
    const res = await request(app)
      .post("/api/auctions")
      .set("Authorization", `Bearer ${jwtToken}`)
      .set("X-Access-Token", strictEnv.ADMIN_COMPONENT_TOKEN)
      .send({ title: "Test", description: "Test", starting_price: 10 });
    assert.notEqual(res.status, 401);
    assert.notEqual(res.status, 403);
  });

  test("POST /api/bids denies public token (lacks write:bids scope)", async () => {
    const jwtToken = createTestJWT();
    const res = await request(app)
      .post("/api/bids")
      .set("Authorization", `Bearer ${jwtToken}`)
      .set("X-Access-Token", strictEnv.PUBLIC_COMPONENT_TOKEN)
      .send({ auction_id: 1, amount: 10 });
    assert.equal(res.status, 403);
    assert.match(res.body.error || String(res.text), /lacks required scope/i);
    assert.match(res.body.error || String(res.text), /write:bids/i);
  });

  test("POST /api/bids allows web token (has write:bids scope)", async () => {
    const jwtToken = createTestJWT();
    const res = await request(app)
      .post("/api/bids")
      .set("Authorization", `Bearer ${jwtToken}`)
      .set("X-Access-Token", strictEnv.WEB_COMPONENT_TOKEN)
      .send({ auction_id: 1, amount: 10 });
    assert.notEqual(res.status, 401);
    assert.notEqual(res.status, 403);
  });

  test("POST /api/bids allows admin token (has wildcard scope)", async () => {
    const jwtToken = createTestJWT();
    const res = await request(app)
      .post("/api/bids")
      .set("Authorization", `Bearer ${jwtToken}`)
      .set("X-Access-Token", strictEnv.ADMIN_COMPONENT_TOKEN)
      .send({ auction_id: 1, amount: 10 });
    assert.notEqual(res.status, 401);
    assert.notEqual(res.status, 403);
  });

  // Test component name in error messages
  test("Error message includes component name for scope mismatch", async () => {
    const jwtToken = createTestJWT();
    const res = await request(app)
      .post("/api/auctions")
      .set("Authorization", `Bearer ${jwtToken}`)
      .set("X-Access-Token", strictEnv.PUBLIC_COMPONENT_TOKEN)
      .send({ title: "Test" });
    assert.equal(res.status, 403);
    assert.match(res.body.error || String(res.text), /public/i);
  });
});

describe("Admin routes", () => {
  test("GET /api/admin/auctions denies missing component token in strict mode", async () => {
    const jwtToken = createTestJWT(1, "admin", "admin@example.com", "admin");
    const res = await request(app)
      .get("/api/admin/auctions")
      .set("Authorization", `Bearer ${jwtToken}`);
    assert.equal(res.status, 401);
    assert.match(res.body.error || String(res.text), /missing|invalid/i);
  });

  test("GET /api/admin/auctions denies non-admin role even with admin component token", async () => {
    const jwtToken = createTestJWT(2, "user", "user@example.com", "user");
    const res = await request(app)
      .get("/api/admin/auctions")
      .set("Authorization", `Bearer ${jwtToken}`)
      .set("X-Access-Token", strictEnv.ADMIN_COMPONENT_TOKEN);
    assert.equal(res.status, 403);
    assert.match(res.body.error || String(res.text), /not authorized/i);
  });

  test("GET /api/admin/auctions allows admin role with admin component token", async () => {
    const jwtToken = createTestJWT(3, "admin", "admin@example.com", "admin");
    const res = await request(app)
      .get("/api/admin/auctions")
      .set("Authorization", `Bearer ${jwtToken}`)
      .set("X-Access-Token", strictEnv.ADMIN_COMPONENT_TOKEN);
    assert.notEqual(res.status, 401);
    assert.notEqual(res.status, 403);
  });
});
