import { defineConfig } from "@playwright/test";

// Smoke test against a running dashboard (npm run start) and a running
// MediCore backend in development mode. Needs E2E_TOKEN (receptionist) and
// E2E_SUPERVISOR_TOKEN from the backend's scripts/dev_token.py.
export default defineConfig({
  testDir: "e2e",
  timeout: 60_000,
  workers: 1,
  reporter: [["list"]],
  use: {
    baseURL: process.env.E2E_BASE_URL ?? "http://localhost:3000",
    channel: process.env.E2E_CHANNEL ?? "chrome",
    viewport: { width: 1440, height: 1000 },
  },
});
