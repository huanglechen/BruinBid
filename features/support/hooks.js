const {
  BeforeAll,
  AfterAll,
  Before,
  After,
  setDefaultTimeout,
  setWorldConstructor,
} = require("@cucumber/cucumber");
const { chromium } = require("@playwright/test");
const { spawn, execSync } = require("child_process");
const path = require("path");

setDefaultTimeout(60 * 1000);

const BASE_URL = process.env.E2E_BASE_URL || "http://localhost:3000";
const API_URL = process.env.API_BASE_URL || "http://localhost:4000";
const ACCEPTANCE_DB_FILE = process.env.ACCEPTANCE_DB_FILE || process.env.DB_FILE || "test.db";
let browser;
let serverProcess;
let spawnedServer = false;
let apiProcess;
let spawnedApi = false;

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

async function isServerUp() {
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 2000);
    await fetch(BASE_URL, { signal: controller.signal });
    clearTimeout(timeout);
    return true;
  } catch (_) {
    return false;
  }
}

async function ensureServer() {
  if (await isServerUp()) {
    return;
  }

  killPort(Number(process.env.PORT || 3000));

  serverProcess = spawn("npm", ["start"], {
    env: {
      ...process.env,
      PORT: process.env.PORT || "3000",
      BROWSER: "none",
      CI: "true",
    },
    stdio: "inherit",
  });
  spawnedServer = true;

  const maxAttempts = 30;
  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    if (await isServerUp()) return;
    await new Promise((res) => setTimeout(res, 1000));
  }
  throw new Error("Dev server did not start in time");
}

async function isApiUp() {
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 2000);
    await fetch(API_URL, { signal: controller.signal });
    clearTimeout(timeout);
    return true;
  } catch (_) {
    return false;
  }
}

async function ensureApiServer() {
  if (await isApiUp()) return;

  killPort(Number(process.env.API_PORT || 4000));
  apiProcess = spawn("npm", ["run", "server"], {
    env: {
      ...process.env,
      PORT: process.env.API_PORT || "4000",
      NODE_ENV: "test",
      DB_FILE: path.resolve(ACCEPTANCE_DB_FILE),
    },
    stdio: "inherit",
  });
  spawnedApi = true;

  const maxAttempts = 30;
  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    if (await isApiUp()) return;
    await new Promise((res) => setTimeout(res, 1000));
  }
  throw new Error("API server did not start in time");
}

class PlaywrightWorld {
  constructor() {
    this.context = null;
    this.page = null;
    this.baseURL = BASE_URL;
  }
}

setWorldConstructor(PlaywrightWorld);

BeforeAll(async () => {
  await ensureApiServer();
  await ensureServer();
  browser = await chromium.launch({ headless: true });
});

Before(async function () {
  this.context = await browser.newContext({ baseURL: this.baseURL });
  this.page = await this.context.newPage();
});

After(async function () {
  if (this.page) {
    await this.page.close();
  }
  if (this.context) {
    await this.context.close();
  }
});

AfterAll(async () => {
  if (browser) {
    await browser.close();
  }
  if (spawnedApi && apiProcess) {
    apiProcess.kill("SIGTERM");
  }
  if (spawnedServer && serverProcess) {
    serverProcess.kill("SIGTERM");
  }
  killPort(Number(process.env.API_PORT || 4000));
  killPort(Number(process.env.PORT || 3000));
});
