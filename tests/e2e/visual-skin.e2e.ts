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

test("five-region map: any region can be selected in any order, visit is idempotent, sea is not clickable", async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.goto("/ui-preview.html?screen=fivemap&lang=ja");
  const region = (id: string) => page.locator(`[data-region-id="region.${id}"]`);
  // free order: pick the last region first
  await region("suishin").click();
  await expect(region("suishin")).toHaveAttribute("data-selected", "true");
  await expect(page.locator('[data-role="map.detail"]')).toContainText("翠森地方");
  await region("shionagi").click();
  await expect(region("shionagi")).toHaveAttribute("data-selected", "true");
  await expect(region("suishin")).toHaveAttribute("data-selected", "false");
  // visiting twice must not double count
  const visit = page.locator('[data-role="map.detail"] button', { hasText: "訪れる" });
  await visit.click();
  await expect(page.getByText("訪問 1/5")).toBeVisible();
  await expect(page.locator('[data-role="map.detail"] button', { hasText: "訪問済み" })).toBeVisible();
  await region("aoko").click();
  await page.locator('[data-role="map.detail"] button', { hasText: "訪れる" }).click();
  await expect(page.getByText("訪問 2/5")).toBeVisible();
  // clicking the open sea (top-left of the map box) selects nothing new
  await page.mouse.click(440, 160);
  await expect(region("aoko")).toHaveAttribute("data-selected", "true");
});

test("five-region map: story progress survives a reload and prerequisite events stay locked", async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  const save = `e2e-story-${Date.now()}`;
  await page.goto(`/ui-preview.html?screen=fivemap&lang=ja&save=${save}`);
  await page.locator('[data-region-id="region.aoko"]').click();
  await page.locator('[data-role="map.detail"] button', { hasText: "訪れる" }).click();
  await page.locator('[data-role="map.detail"] button', { hasText: /^イベント$/ }).click();
  await expect(page.locator('[data-role="story.dialogue"]')).toBeVisible();
  const next = page.locator('[data-role="story.dialogue.next"]');
  for (let i = 0; i < 40 && (await page.locator('[data-role="story.dialogue"]').count()) > 0 && (await next.count()) > 0; i += 1) await next.click();
  await expect(page.locator('[data-role="map.events"]')).toContainText("1/20");
  await page.reload();
  await page.locator('[data-region-id="region.aoko"]').click();
  await expect(page.locator('[data-role="map.events"]')).toContainText("1/20");
  await expect(page.getByText("訪問 1/5")).toBeVisible();
  // a later event cannot be forced: its row stays masked
  await expect(page.locator('[data-role="map.events"] li[data-status="locked"]').first()).toContainText("???");
});

test("five-region map: closing a story dialogue early does not complete the event; reading it to the end does", async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.goto(`/ui-preview.html?screen=fivemap&lang=ja&save=e2e-cancel-${Date.now()}`);
  await page.locator('[data-region-id="region.aoko"]').click();
  const play = page.locator('[data-role="map.detail"] button', { hasText: /^イベント$/ });
  await play.click();
  await expect(page.locator('[data-role="story.dialogue"]')).toBeVisible();
  await page.locator('[data-role="story.dialogue.next"]').click();
  await page.getByRole("button", { name: "閉じる" }).click();
  await expect(page.locator('[data-role="story.dialogue"]')).toHaveCount(0);
  await expect(page.locator('[data-role="map.events"]')).toContainText("0/20");
  await play.click();
  const next = page.locator('[data-role="story.dialogue.next"]');
  for (let i = 0; i < 40 && (await next.count()) > 0; i += 1) await next.click();
  await expect(page.locator('[data-role="map.events"]')).toContainText("1/20");
  // the modal must be gone after completion so the map stays usable
  await expect(page.locator('[data-role="story.dialogue"]')).toHaveCount(0);
  await page.locator('[data-region-id="region.shionagi"]').click();
  await expect(page.locator('[data-region-id="region.shionagi"]')).toHaveAttribute("data-selected", "true");
});

test("story dialogue: narration has no name plate, a character line does", async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.goto(`/ui-preview.html?screen=fivemap&lang=ja&save=e2e-narr-${Date.now()}`);
  await page.locator('[data-region-id="region.aoko"]').click();
  await page.locator('[data-role="map.detail"] button', { hasText: /^イベント$/ }).click();
  const plate = page.locator('[data-role="story.dialogue"] .skin-dialogue-name');
  await expect(plate).toHaveCount(0); // PRO001 line 1 is narration
  await page.locator('[data-role="story.dialogue.next"]').click();
  await expect(plate).toHaveCount(1);
});
