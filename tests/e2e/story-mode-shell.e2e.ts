import { expect, test, type Page } from "@playwright/test";

const dialogue = (page: Page) => page.locator('[data-role="story.dialogue"]');

async function readToEnd(page: Page): Promise<void> {
  for (let step = 0; step < 80 && (await dialogue(page).count()) > 0; step += 1) {
    const choice = page.locator('[data-role="story.dialogue"] .skin-dialogue-choice').first();
    if (await choice.count()) {
      await choice.click();
      continue;
    }
    const next = page.locator('[data-role="story.dialogue.next"]');
    if (await next.count()) await next.click();
  }
}

test("title enters story map and story progress survives free-cooking mode", async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.goto("/");

  await page.getByRole("button", { name: /ストーリーを始める/ }).click();
  await expect(dialogue(page)).toBeVisible();
  await readToEnd(page);
  await expect(page.locator('[data-role="map.five"]')).toBeVisible();

  await page.locator('[data-region-id="region.shionagi"]').click();
  await page.locator('[data-role="map.detail"] button', { hasText: "訪れる" }).click();
  await expect(page.getByText("訪問 1/5")).toBeVisible();
  await page.locator('[data-role="map.detail"] button', { hasText: /^戻る$/ }).click();

  await page.getByRole("button", { name: /ラーメン制作モード（自由制作）/ }).click();
  await expect(page.locator(".dish-canvas")).toBeVisible();
  await page.getByRole("button", { name: /タイトルへ/ }).click();

  const storyRecord = await page.evaluate(() => localStorage.getItem("ramen-sim.story-map.v1:slot1"));
  const freeRecord = await page.evaluate(() => localStorage.getItem("ramen-sim-hyogo:prototype-cooking:browser-prototype"));
  expect(storyRecord).not.toBeNull();
  expect(freeRecord).not.toBeNull();

  await page.getByRole("button", { name: /続きから/ }).click();
  await expect(page.locator('[data-role="map.five"]')).toBeVisible();
  await page.locator('[data-region-id="region.shionagi"]').click();
  await expect(page.getByText("訪問 1/5")).toBeVisible();
  await page.screenshot({ path: "docs/screenshots/story-mode-shell-ja.png", fullPage: true });
});

test("story entry uses the selected English locale at 1280x720", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto("/");
  await page.getByLabel("Language").selectOption("en");
  await page.getByRole("button", { name: /Begin Story/ }).click();

  await expect(page.getByRole("button", { name: "Map" })).toBeVisible();
  await expect(dialogue(page)).toBeVisible();
  await page.getByRole("button", { name: "Read later" }).click();
  await expect(dialogue(page)).toHaveCount(0);
  await expect(page.locator('[data-role="map.five"]')).toBeVisible();
});

test("a corrupt story slot is quarantined only after the player chooses start fresh", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("ramen-sim.story-map.v1:slot1", "{broken"));
  await page.goto("/");
  await page.getByRole("button", { name: /セーブを確認/ }).click();
  await expect(page.locator('[data-role="story.save-corrupt"]')).toBeVisible();

  await page.locator('[data-role="story.start-fresh"]').click();
  await expect(dialogue(page)).toBeVisible();
  const [original, replacement] = await page.evaluate(() => [
    localStorage.getItem("ramen-sim.story-map.v1:slot1.corrupt"),
    localStorage.getItem("ramen-sim.story-map.v1:slot1"),
  ]);
  expect(original).toBe("{broken");
  expect(JSON.parse(replacement ?? "null")).toMatchObject({ schemaVersion: 1, state: { completedEventIds: [] } });
});
