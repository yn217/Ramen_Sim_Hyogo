import { expect, test, type Page } from "@playwright/test";

// QA02 (shop slice): pixel baselines for the shop and day-result screens at the target viewports, ja and en.
// Baselines are platform-specific (Playwright suffixes them with the OS), so they are enforced where they were generated.
// Update intentionally with: npx playwright test visual-shop --update-snapshots
const VIEWPORTS = [
  { name: "1280x720", width: 1280, height: 720 },
  { name: "1920x1080", width: 1920, height: 1080 },
  { name: "low-1024x576", width: 1024, height: 576 },
] as const;

async function toResult(page: Page, english: boolean): Promise<void> {
  const advance = page.getByRole("button", { name: english ? /Advance phase/ : /フェーズを進める/ });
  await advance.click();
  await advance.click();
  await page.getByRole("button", { name: english ? "Open for business" : "営業開始" }).click();
  await page.getByRole("button", { name: english ? "See results" : "結果を見る" }).click();
}

for (const viewport of VIEWPORTS) {
  for (const locale of ["ja", "en"] as const) {
    test(`shop screen ${viewport.name} ${locale}`, async ({ page }) => {
      await page.setViewportSize({ width: viewport.width, height: viewport.height });
      await page.emulateMedia({ reducedMotion: "reduce", colorScheme: "light" });
      await page.goto("/shop-preview.html");
      if (locale === "en") await page.getByRole("button", { name: "English" }).click();
      await expect(page.locator("main")).toHaveScreenshot(`shop-${viewport.name}-${locale}.png`, { animations: "disabled" });
    });

    test(`day result screen ${viewport.name} ${locale}`, async ({ page }) => {
      await page.setViewportSize({ width: viewport.width, height: viewport.height });
      await page.emulateMedia({ reducedMotion: "reduce", colorScheme: "light" });
      await page.goto("/shop-preview.html");
      if (locale === "en") await page.getByRole("button", { name: "English" }).click();
      await toResult(page, locale === "en");
      await expect(page.locator("main")).toHaveScreenshot(`result-${viewport.name}-${locale}.png`, { animations: "disabled" });
    });
  }
}

test("375px phone width has no horizontal page scroll on the shop screen", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/shop-preview.html");
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});
