"use strict";

const { spawn } = require("child_process");
const path = require("path");

const PORT = process.env.PORT || "4000";
const DB_FILE = process.env.DB_FILE || "test.db";
const HEALTH_URL = `http://localhost:${PORT}/api/health`;

function wait(ms) {
  return new Promise((res) => setTimeout(res, ms));
}

async function waitForHealth(maxAttempts = 30, delayMs = 500) {
  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 1500);
      const res = await fetch(HEALTH_URL, { signal: controller.signal });
      clearTimeout(timeout);
      if (res.ok) return true;
    } catch (_) {
      // keep waiting
    }
    await wait(delayMs);
  }
  return false;
}

async function main() {
  console.log(`Starting API on port ${PORT} using DB ${DB_FILE} for stress test...`);
  const apiProcess = spawn("node", ["server/index.js"], {
    env: {
      ...process.env,
      PORT,
      DB_FILE: path.resolve(DB_FILE),
      NODE_ENV: "test",
      QUIET_LOGS: "1",
    },
    stdio: "inherit",
  });

  const cleanup = () => {
    if (apiProcess && !apiProcess.killed) {
      try {
        apiProcess.kill("SIGTERM");
      } catch (_) {}
    }
  };
  process.on("SIGINT", () => {
    cleanup();
    process.exit(1);
  });
  process.on("SIGTERM", () => {
    cleanup();
    process.exit(1);
  });

  const healthy = await waitForHealth();
  if (!healthy) {
    console.error("API server did not become healthy in time.");
    cleanup();
    process.exit(1);
  }

  console.log("API is up; running artillery...");
  const artillery = spawn("npx", ["artillery", "run", "artillery.yml"], {
    stdio: "inherit",
    env: process.env,
  });

  const code = await new Promise((resolve) => artillery.on("exit", resolve));
  cleanup();
  if (code !== 0) {
    console.error(`Stress test failed with exit code ${code}.`);
    process.exit(code);
  }
  console.log("Stress test completed successfully.");
}

main().catch((err) => {
  console.error("Stress test runner failed:", err);
  process.exit(1);
});
