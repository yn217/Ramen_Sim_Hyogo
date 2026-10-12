import { expect, test } from "@playwright/test";

// QA02 (UI skin): pixel baselines for the skin preview screens. win32-only baselines like visual-shop.
// Pixel baselines are kept for 1280x720 only (repo size); 1920x1080 still checks that no art part is missing.
// Update intentionally with: npx playwright test visual-skin --update-snapshots
const SCREENS = ["cooking", "title", "map", "story"] as const;
const VIEWPORTS = [{ name: "1280x720", width: 1280, height: 720 }, { name: "1920x1080", width: 1920, height: 1080 }] as const;

for (const screen of SCREENS) for (const viewport of VIEWPORTS) for (const lang of ["ja", "en"] as const) {
  test(`skin ${screen} ${viewport.name} ${lang}`, async ({ page }) => {
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    await page.emulateMedia({ reducedMotion: "reduce", colorScheme: "light" });
    await page.goto(`/ui-preview.html?screen=${screen}&lang=${lang}`);
    await page.waitForLoadState("networkidle");
    await expect(page.locator("img[data-missing-part], [data-missing-part]")).toHaveCount(0);
    if (viewport.width === 1280) await expect(page).toHaveScreenshot(`skin-${screen}-${viewport.name}-${lang}.png`, { animations: "disabled", maxDiffPixelRatio: 0.002 });
  });
}

test("skin sprite button changes state with the mouse", async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.goto("/ui-preview.html?screen=cooking");
  const taste = page.locator('button[data-variant="taste"]');
  await expect(taste).toHaveAttribute("data-state", "normal");
  await taste.hover();
  await expect(taste).toHaveAttribute("data-state", "hover");
  await page.mouse.down();
  await expect(taste).toHaveAttribute("data-state", "pressed");
  await page.mouse.up();
});

test("journal kind tabs filter the entries and quest rows can be tracked", async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.goto("/ui-preview.html?screen=journal");
  const rows = page.locator('[data-role="journal"] li');
  const all = await rows.count();
  await page.getByRole("tab", { name: /^地域/ }).click();
  const regions = await rows.count();
  expect(regions).toBeGreaterThan(0);
  expect(regions).toBeLessThan(all);
  await page.goto("/ui-preview.html?screen=quests");
  const second = page.locator('[data-role="quest.log"] button[data-status="available"], [data-role="quest.log"] button[data-status="active"]').first();
  await second.click();
  await expect(page.locator('[data-role="quest.tracked"]')).toBeVisible();
});
