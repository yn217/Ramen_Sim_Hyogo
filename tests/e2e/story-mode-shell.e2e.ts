import { expect, test, type Page } from "@playwright/test";

const dialogue = (page: Page) => page.locator('[data-role="story.dialogue"]');

test.describe.configure({ timeout: 90_000 });

async function openGame(page: Page): Promise<void> {
  page.setDefaultNavigationTimeout(90_000);
  await page.goto("/");
}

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
  await openGame(page);

  await page.getByRole("button", { name: /ストーリーを始める|ストーリーを選ぶ/ }).click();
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

  const storyRecord = await page.evaluate(() => localStorage.getItem("ramen-sim-hyogo:game:story-slot-1"));
  const freeRecord = await page.evaluate(() => localStorage.getItem("ramen-sim-hyogo:prototype-cooking:browser-prototype"));
  expect(storyRecord).not.toBeNull();
  expect(JSON.parse(storyRecord ?? "null")).toMatchObject({ state: { storyProgress: { visitedRegions: { "region.shionagi": { visitIds: ["visit:region.shionagi"] } } } } });
  expect(JSON.parse(storyRecord ?? "null")).toMatchObject({ state: { inventory: { money: 100 } } });
  expect(freeRecord).not.toBeNull();

  await page.getByRole("button", { name: /続きから|ストーリーを選ぶ/ }).click();
  await expect(page.getByRole("button", { name: "続きから" })).toBeVisible();
  await page.getByRole("button", { name: "続きから" }).click();
  await expect(page.locator('[data-role="map.five"]')).toBeVisible();
  await page.locator('[data-region-id="region.shionagi"]').click();
  await expect(page.getByText("訪問 1/5")).toBeVisible();
  await page.screenshot({ path: "docs/screenshots/story-mode-shell-ja.png", fullPage: true });
});

test("new story confirmation resets only story progress and preserves free cooking", async ({ page }) => {
  await openGame(page);
  await page.getByRole("button", { name: /ストーリーを始める|ストーリーを選ぶ/ }).click();
  await expect(dialogue(page)).toBeVisible();
  await page.getByRole("button", { name: /あとで読む/ }).click();
  await expect(page.locator('[data-role="map.five"]')).toBeVisible();
  await page.locator('[data-region-id="region.shionagi"]').click();
  await page.locator('[data-role="map.detail"] button', { hasText: "訪れる" }).click();
  await page.locator('[data-role="map.detail"] button', { hasText: /^戻る$/ }).click();
  await page.getByRole("button", { name: /ラーメン制作モード（自由制作）/ }).click();
  await page.getByRole("button", { name: /タイトルへ/ }).click();
  const freeBefore = await page.evaluate(() => localStorage.getItem("ramen-sim-hyogo:prototype-cooking:browser-prototype"));

  await page.getByRole("button", { name: /続きから|ストーリーを選ぶ/ }).click();
  await page.getByRole("button", { name: "はじめから" }).click();
  page.once("dialog", (dialog) => dialog.dismiss());
  await page.getByRole("button", { name: "はじめから" }).click();
  await expect(page.getByRole("button", { name: "続きから" })).toBeVisible();
  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: "はじめから" }).click();
  await expect(dialogue(page)).toBeVisible();

  const [storyAfter, freeAfter] = await page.evaluate(() => [
    localStorage.getItem("ramen-sim-hyogo:game:story-slot-1"),
    localStorage.getItem("ramen-sim-hyogo:prototype-cooking:browser-prototype"),
  ]);
  expect(JSON.parse(storyAfter ?? "null")).toMatchObject({ state: { storyProgress: { completedEventIds: [], visitedRegions: {} }, inventory: { money: 100 } } });
  expect(freeAfter).toBe(freeBefore);
});

test("story entry uses the selected English locale at 1280x720", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await openGame(page);
  await page.getByRole("combobox", { name: /言語|Language/ }).selectOption("en");
  await page.getByRole("button", { name: /Begin Story/ }).click();

  await expect(page.getByRole("button", { name: "Map" })).toBeVisible();
  await expect(dialogue(page)).toBeVisible();
  await page.getByRole("button", { name: "Read later" }).click();
  await expect(dialogue(page)).toHaveCount(0);
  await expect(page.locator('[data-role="map.five"]')).toBeVisible();
});

test("migrates an existing standalone story save into the GameSession slot without deleting the source", async ({ page }) => {
  const oldKey = "ramen-sim.story-map.v1:slot1";
  await page.addInitScript((key) => localStorage.setItem(key, JSON.stringify({ schemaVersion: 1, state: {
    completedEventIds: ["PRO001"], unlockedIngredientIds: [], unlockedTechniqueIds: [], flags: [], money: 42,
    occurrenceHistory: ["PRO001:once"], ingredientUnlockGameDays: {}, techniqueUnlockGameDays: {}, visitedRegions: {},
  } })), oldKey);
  await openGame(page);

  const [legacy, migrated] = await page.evaluate((key) => [
    localStorage.getItem(key),
    localStorage.getItem("ramen-sim-hyogo:game:story-slot-1"),
  ], oldKey);
  expect(legacy).not.toBeNull();
  expect(JSON.parse(migrated ?? "null")).toMatchObject({ state: { inventory: { money: 42 }, storyProgress: { completedEventIds: ["PRO001"] } } });
  await page.getByRole("button", { name: /ストーリーを選ぶ/ }).click();
  await page.getByRole("button", { name: "続きから" }).click();
  await expect(page.getByRole("button", { name: /マップ/ })).toBeVisible();
});

test("a corrupt story slot is quarantined only after the player chooses start fresh", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("ramen-sim-hyogo:game:story-slot-1", "{broken"));
  await page.goto("/");
  await page.getByRole("button", { name: /セーブを確認/ }).click();
  await expect(page.locator('[data-role="story.save-corrupt"]')).toBeVisible();

  await page.locator('[data-role="story.start-fresh"]').click();
  await expect(dialogue(page)).toBeVisible();
  const [original, replacement] = await page.evaluate(() => [
    localStorage.getItem("ramen-sim-hyogo:game:story-slot-1.corrupt"),
    localStorage.getItem("ramen-sim-hyogo:game:story-slot-1"),
  ]);
  expect(original).toBe("{broken");
  expect(JSON.parse(replacement ?? "null")).toMatchObject({ schemaVersion: 1, state: { storyProgress: { completedEventIds: [] }, inventory: { money: 100 } } });
});
