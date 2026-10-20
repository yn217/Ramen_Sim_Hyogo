import { defineConfig } from "@playwright/test";

/**
 * Minimal browser E2E (ADR-001). Kept out of Vitest: files are named *.e2e.ts, which Vitest's default include ignores.
 * Run: npm run test:e2e   (first time on a machine: npx playwright install chromium)
 */
const port = Number(process.env["PW_PORT"] ?? 5199);
const devPort = Number(process.env["PW_DEV_PORT"] ?? 5198);
const host = "127.0.0.1";
/**
 * Specs that open the dev-only preview pages (ui-preview.html, shop-preview.html, dialogue-preview.html). Those pages are not part of
 * the production build, so they run against the Vite dev server; every other spec runs against the production build (`vite preview`).
 */
const DEV_PAGE_SPECS = ["bwl004-review", "bwl017-review", "cooking-bwl004-chashu-draft", "dialogue-preview", "shop-day", "story-kitchen", "story-map", "story-transition", "story-reward-reveal", "visual-shop", "visual-skin", "s-rank-draft-fx"].map((name) => new RegExp(`${name}\.e2e\.ts$`));

export default defineConfig({
  testDir: "tests/e2e",
  testMatch: "**/*.e2e.ts",
  timeout: 30_000,
  fullyParallel: false,
  // Keep the original snapshot names: the project split (production / dev-pages) must not rename the committed baselines.
  snapshotPathTemplate: "{snapshotDir}/{testFileDir}/{testFileName}-snapshots/{arg}{-snapshotSuffix}{ext}",
  reporter: [["list"]],
  use: { trace: "retain-on-failure" },
  projects: [
    { name: "production", testIgnore: DEV_PAGE_SPECS, use: { baseURL: `http://${host}:${port}` } },
    { name: "dev-pages", testMatch: DEV_PAGE_SPECS, timeout: 90_000, use: { baseURL: `http://${host}:${devPort}` } },
  ],
  webServer: [
    {
      command: `npm run preview -- --host ${host} --port ${port} --strictPort`,
      url: `http://${host}:${port}/`,
      reuseExistingServer: true,
      timeout: 60_000,
    },
    {
      command: `npm run dev -- --host ${host} --port ${devPort} --strictPort`,
      url: `http://${host}:${devPort}/`,
      reuseExistingServer: true,
      timeout: 120_000,
    },
  ],
});
