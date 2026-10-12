import { expect, test, type Page } from "@playwright/test";

const dialogue = (page: Page) => page.locator('[data-role="story.dialogue"]');
async function readToEnd(page: Page): Promise<void> {
  for (let step = 0; step < 120 && (await dialogue(page).count()) > 0; step += 1) {
    const choice = page.locator('[data-role="story.dialogue"] .skin-dialogue-choice').first();
    if (await choice.count()) { await choice.click(); continue; }
    const next = page.locator('[data-role="story.dialogue.next"]');
    if (await next.count()) await next.click();
  }
}

test("real app: prologue -> map -> cooking event -> story kitchen (rescue, taste) -> map -> event completes", async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.goto("/");
  await page.getByRole("button", { name: /ストーリーを始める|ストーリーを選ぶ/ }).click();
  await readToEnd(page);
  await expect(page.locator('[data-role="map.five"]')).toBeVisible();

  // a cooking event routes to the story kitchen instead of doing nothing
  const kitchenScreen = page.locator('[data-role="story.kitchen-screen"]');
  for (let attempt = 0; attempt < 12 && (await kitchenScreen.count()) === 0; attempt += 1) {
    await page.locator('[data-region-id="region.aoko"]').click();
    const main = page.locator('[data-role="map.detail"] button', { hasText: /^イベント$|料理で挑戦|大会へ/ }).first();
    await main.click();
    await readToEnd(page);
  }
  await expect(kitchenScreen).toBeVisible();
  await expect(page.locator('[data-role="story.day"]')).toContainText("1日目");
  await expect(page.locator('[data-role="story.taste"]')).toBeDisabled();

  await page.locator('[data-role="story.rescue"]').click();
  await page.locator('[data-role="story.taste"]').click();
  await expect(page.locator('[data-role="story.facts.techniques"]')).toContainText("tech.clear_stock");

  // back on the map the same event now plays and completes (the result came from the real tasting)
  await page.getByRole("button", { name: /マップへ戻る/ }).click();
  await page.locator('[data-region-id="region.aoko"]').click();
  const before = await page.locator('[data-role="map.events"]').innerText();
  await page.locator('[data-role="map.detail"] button', { hasText: /^イベント$/ }).first().click();
  await expect(dialogue(page)).toBeVisible();
  await readToEnd(page);
  expect(await page.locator('[data-role="map.events"]').innerText()).not.toBe(before);

  await page.screenshot({ path: "docs/ui-skin/screenshots/story-journey/story-integration-map.png" });
});
