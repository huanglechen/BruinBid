import { test as base, expect } from "@playwright/test";
import { execSync, spawn } from "child_process";
import path from "path";

const DB_FILE = process.env.E2E_DB_FILE || "test.db";
const API_PORT = process.env.API_PORT || "4000";
const API_BASE_URL = process.env.API_BASE_URL || `http://localhost:${API_PORT}`;
const WEB_PORT = process.env.WEB_PORT || "3000";
const WEB_BASE_URL = process.env.WEB_BASE_URL || `http://localhost:${WEB_PORT}`;

let apiProcess;
let apiReady = false;
let apiSpawned = false;
let webProcess;
let webReady = false;
let webSpawned = false;
let webStarting;

function killPort(port) {
  try {
    const output = execSync(`lsof -ti :${port} -sTCP:LISTEN`, { stdio: ["ignore", "pipe", "ignore"] })
      .toString()
      .trim();
    if (!output) return;
    const pids = output
      .split("\n")
      .map((s) => s.trim())
      .filter(Boolean);
    for (const pid of pids) {
      try { process.kill(Number(pid)); } catch (_) {}
    }
  } catch (_) {
    // best-effort cleanup
  }
}

const cleanupPorts = () => {
  killPort(Number(API_PORT));
  killPort(3000);
  killPort(Number(WEB_PORT));
};

process.on("exit", cleanupPorts);
process.on("SIGINT", () => { cleanupPorts(); process.exit(0); });
process.on("SIGTERM", () => { cleanupPorts(); process.exit(0); });

async function isApiUp() {
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 1500);
    const res = await fetch(`${API_BASE_URL}/api/health`, { signal: controller.signal });
    clearTimeout(timeout);
    return res.ok;
  } catch (_) {
    return false;
  }
}

async function isWebUp() {
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 1500);
    const res = await fetch(`${WEB_BASE_URL}/`, { signal: controller.signal });
    clearTimeout(timeout);
    return res.ok;
  } catch (_) {
    return false;
  }
}

async function seedDb() {
  execSync("node server/seed.js --init-schema --reset", {
    stdio: "ignore",
    env: { ...process.env, DB_FILE: path.resolve(DB_FILE) },
  });
}

async function ensureApiServer() {
  if (apiReady) {
    // If a previous test killed the server, reset the flag
    if (await isApiUp()) return;
    apiReady = false;
  }
  if (await isApiUp()) {
    apiReady = true;
    return;
  }
  await seedDb();
  apiProcess = spawn("node", ["server/index.js"], {
    env: {
      ...process.env,
      PORT: API_PORT,
      DB_FILE: path.resolve(DB_FILE),
      NODE_ENV: "test",
      QUIET_LOGS: "1",
    },
    stdio: "inherit",
  });
  apiSpawned = true;
  const maxAttempts = 20;
  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    if (await isApiUp()) {
      apiReady = true;
      return;
    }
    await new Promise((res) => setTimeout(res, 500));
  }
  throw new Error("API server did not start in time");
}

async function ensureWebServer() {
  if (webProcess && !webProcess.killed && webReady && (await isWebUp())) return;
  if (webStarting) {
    await webStarting;
    return;
  }
  webStarting = (async () => {
    if (await isWebUp()) {
      webReady = true;
      return;
    }
    killPort(Number(WEB_PORT));
    webProcess = spawn("npm", ["start"], {
      env: {
        ...process.env,
        PORT: WEB_PORT,
        BROWSER: "none",
        NODE_ENV: "test",
      },
      stdio: "inherit",
    });
    webSpawned = true;
    const maxAttempts = 80;
    for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
      if (await isWebUp()) {
        webReady = true;
        return;
      }
      await new Promise((res) => setTimeout(res, 500));
    }
    throw new Error("Web server did not start in time");
  })();
  await webStarting;
}

async function loginViaApi({ email, password }) {
  const res = await fetch(`${API_BASE_URL}/api/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Failed to login user: ${body}`);
  }
  return res.json();
}

async function createUserViaApi({ username, email, password }) {
  await ensureApiServer();
  const unique = username || `user-${Date.now()}-${Math.floor(Math.random() * 1e4)}`;
  const userEmail = email || `${unique}@example.com`;
  const userPassword = password || "Password1!";
  const res = await fetch(`${API_BASE_URL}/api/users`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username: unique, email: userEmail, password: userPassword }),
  });
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Failed to create user: ${body}`);
  }
  const data = await res.json();
  const login = await loginViaApi({ email: userEmail, password: userPassword });
  return { user_id: data.userId, username: unique, email: userEmail, password: userPassword, token: login.token };
}

async function topUpUser(user, amount) {
  const { user_id, token } = user;
  if (!token) throw new Error("topUpUser requires a user with token");
  await ensureApiServer();
  const res = await fetch(`${API_BASE_URL}/api/users/${user_id}/topup`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify({ amount }),
  });
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Failed to top up user ${user_id}: ${body}`);
  }
  return res.json();
}

function futureIso(minutesAhead = 60) {
  const dt = new Date(Date.now() + minutesAhead * 60 * 1000);
  const pad = (n) => String(n).padStart(2, "0");
  return `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}T${pad(dt.getHours())}:${pad(
    dt.getMinutes()
  )}`;
}

async function createAuctionViaApi({ sellerId, token, title, startingBid = 50, minIncrement = 5, minutesAhead = 120 }) {
  if (!token) throw new Error("createAuctionViaApi requires token for seller");
  await ensureApiServer();
  const fd = new FormData();
  fd.append("seller_id", sellerId);
  fd.append("title", title);
  fd.append("description", "Automated e2e listing");
  fd.append("starting_bid", startingBid);
  fd.append("end_time", futureIso(minutesAhead));
  fd.append("category_id", "");
  fd.append("min_increment", minIncrement);

  const res = await fetch(`${API_BASE_URL}/api/auctions`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
    body: fd,
  });
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Failed to create auction: ${body}`);
  }
  return res.json();
}

async function loginThroughUi(page, { email, password }) {
  await ensureApiServer();
  await ensureWebServer();
  await page.goto("/login");
  await page.getByLabel(/Email/i).fill(email);
  await page.getByLabel(/Password/i).fill(password);
  await page.getByRole("button", { name: /Log In/i }).click();
  await expect(page).toHaveURL(/\/$/, { timeout: 10000 });
}

const test = base;

test.beforeAll(async () => {
  await ensureApiServer();
  await ensureWebServer();
});

test.beforeEach(async () => {
  await ensureApiServer();
});

test.afterAll(async () => {
  // Do not tear down between spec files; global process exit handlers will clean up.
});

export { test, expect, createUserViaApi, topUpUser, createAuctionViaApi, loginThroughUi };
