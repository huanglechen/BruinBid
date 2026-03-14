// @ts-check
import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./e2e",
  workers: 1,
  use: {
    baseURL: process.env.E2E_BASE_URL || "http://localhost:3000",
    headless: true,
    viewport: { width: 1280, height: 720 },
  },
  webServer: {
    command: "npm start",
    url: process.env.E2E_BASE_URL || "http://localhost:3000",
    reuseExistingServer: true,
    timeout: 120 * 1000,
    env: {
      ...process.env,
      BROWSER: "none", // prevent CRA from trying to open a browser in CI/headless runs
      NODE_OPTIONS: "--no-deprecation", // silence webpack-dev-server deprecation warnings during tests
    },
  },
});
