import { defineConfig } from "@playwright/test";

/**
 * Minimal browser E2E (ADR-001). Kept out of Vitest: files are named *.e2e.ts, which Vitest's default include ignores.
 * Run: npm run test:e2e   (first time on a machine: npx playwright install chromium)
 */
const port = Number(process.env["PW_PORT"] ?? 5199);
const host = "127.0.0.1";

export default defineConfig({
  testDir: "tests/e2e",
  testMatch: "**/*.e2e.ts",
  timeout: 30_000,
  fullyParallel: false,
  reporter: [["list"]],
  use: { baseURL: `http://${host}:${port}`, trace: "retain-on-failure" },
  webServer: {
    command: `npx vite --host ${host} --port ${port} --strictPort`,
    url: `http://${host}:${port}/shop-preview.html`,
    reuseExistingServer: true,
    timeout: 60_000,
  },
});
