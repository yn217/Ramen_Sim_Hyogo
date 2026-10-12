import { defineConfig } from "@playwright/test";

/**
 * Minimal browser E2E (ADR-001). Kept out of Vitest: files are named *.e2e.ts, which Vitest's default include ignores.
 * Run: npm run test:e2e   (first time on a machine: npx playwright install chromium)
 */
export default defineConfig({
  testDir: "tests/e2e",
  testMatch: "**/*.e2e.ts",
  timeout: 30_000,
  fullyParallel: false,
  reporter: [["list"]],
  use: { baseURL: "http://localhost:5199", trace: "retain-on-failure" },
  webServer: {
    command: "npx vite --port 5199 --strictPort",
    url: "http://localhost:5199/shop-preview.html",
    reuseExistingServer: true,
    timeout: 60_000,
  },
});
