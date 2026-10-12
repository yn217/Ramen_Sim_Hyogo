import { expect, test, type Page } from "@playwright/test";

// Story-mode journey on the five-province map (real EventEngine + ExplorationService + persisted story save).
const url = (save: string, extra = "") => `/ui-preview.html?screen=fivemap&lang=ja&save=${save}${extra}`;
const dialogue = (page: Page) => page.locator('[data-role="story.dialogue"]');

/** Read a conversation to its end; a choice is answered with its first option. Returns the number of choices met. */
async function readToEnd(page: Page): Promise<number> {
  let choices = 0;
  for (let i = 0; i < 60 && (await dialogue(page).count()) > 0; i += 1) {
    const choice = page.locator('[data-role="story.dialogue"] .skin-dialogue-choice').first();
    if ((await choice.count()) > 0) {
      await choice.click();
      choices += 1;
      continue;
    }
    const next = page.locator('[data-role="story.dialogue.next"]');
    if ((await next.count()) > 0) await next.click();
  }
  return choices;
}

test("journey: prologue (with a choice) -> map -> region -> event -> reward -> save -> resume", async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  const save = `e2e-journey-${Date.now()}`;
  await page.goto(url(save));

  // 1. the prologue starts by itself and contains a choice (PRO003)
  await expect(dialogue(page)).toBeVisible();
  const choices = await readToEnd(page);
  expect(choices).toBeGreaterThanOrEqual(1);
  await expect(dialogue(page)).toHaveCount(0);

  // 2. the map is usable; the prologue events are recorded in the real state
  await expect(page.locator('[data-role="map.five"]')).toBeVisible();
  await page.locator('[data-region-id="region.aoko"]').click();
  await expect(page.locator('[data-role="map.events"]')).toContainText("3/20");

  // 3. visit a region, play its next available event, and get its reward
  await page.locator('[data-role="map.detail"] button', { hasText: "訪れる" }).click();
  await expect(page.getByText("訪問 1/5")).toBeVisible();
  await page.locator('[data-role="map.detail"] button', { hasText: /^イベント$/ }).click();
  await expect(dialogue(page)).toBeVisible();
  await readToEnd(page);
  await expect(page.locator('[data-role="map.events"]')).toContainText("4/20");
  await expect(page.locator('[data-role="story.reward"]')).toContainText("報酬を獲得しました");
  await page.locator('[data-role="story.reward-close"]').click();
  await expect(page.locator('[data-role="story.reward"]')).toHaveCount(0);
  await expect(page.locator('[data-ingredient="ingredient.egg"], [data-ingredient="ingredient.scallion"]').first()).toHaveAttribute("data-unlocked", "true");

  // 4. resume: reload restores everything and the prologue does not replay
  await page.reload();
  await expect(dialogue(page)).toHaveCount(0);
  await page.locator('[data-region-id="region.aoko"]').click();
  await expect(page.locator('[data-role="map.events"]')).toContainText("4/20");
  await expect(page.getByText("訪問 1/5")).toBeVisible();
});

test("closing the prologue early leaves it unplayed and the map usable; the event can be replayed", async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.goto(url(`e2e-later-${Date.now()}`));
  await expect(dialogue(page)).toBeVisible();
  await page.getByRole("button", { name: "あとで読む" }).click();
  await expect(dialogue(page)).toHaveCount(0);
  await page.locator('[data-region-id="region.shionagi"]').click(); // free order
  await expect(page.locator('[data-region-id="region.shionagi"]')).toHaveAttribute("data-selected", "true");
  await page.locator('[data-region-id="region.aoko"]').click();
  await expect(page.locator('[data-role="map.events"]')).toContainText("0/20");
  await page.locator('[data-role="map.detail"] button', { hasText: /^イベント$/ }).click();
  await readToEnd(page);
  await expect(page.locator('[data-role="map.events"]')).toContainText("1/20");
});

test("seasonal ingredients are shown per region, season is display-only, and the sea is not clickable", async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.goto(url(`e2e-season-${Date.now()}`, "&day=1"));
  await page.getByRole("button", { name: "あとで読む" }).click();
  await page.locator('[data-region-id="region.shionagi"]').click();
  await expect(page.locator('[data-role="map.detail"] [data-ingredient]')).toHaveCount(2);
  await expect(page.locator('[data-role="map.events"]')).toContainText("今の季節: 春");
  const onion = page.locator('[data-ingredient="ingredient.onion"]');
  await expect(onion).toContainText("春・夏");
  await expect(onion).toHaveAttribute("data-in-season", "true");
  await expect(onion).toHaveAttribute("data-unlocked", "false"); // in season but NOT unlocked: season never grants use
  await expect(page.locator('[data-ingredient="ingredient.octopus"]')).toHaveAttribute("data-in-season", "false");
  await page.locator('[data-region-id="region.setsurei"]').click();
  await expect(page.locator('[data-ingredient="ingredient.crab"]')).toContainText("冬");
  await expect(page.locator('[data-ingredient="ingredient.crab"]')).toHaveAttribute("data-cookable", "false"); // no numeric catalog entry
  await page.locator('[data-region-id="region.aoko"]').click();
  await expect(page.locator('[data-ingredient="ingredient.noodles"]')).toContainText("通年");
  await expect(page.locator('[data-ingredient="ingredient.noodles"]')).toHaveAttribute("data-cookable", "true");
  const before = await page.locator('[data-selected="true"]').count();
  await page.mouse.click(440, 160); // open sea
  expect(await page.locator('[data-selected="true"]').count()).toBe(before);
});

test("a corrupt story save is never overwritten silently; the player chooses", async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  const save = `e2e-corrupt-${Date.now()}`;
  await page.goto(url(save));
  await page.evaluate((key) => window.localStorage.setItem(key, "{broken"), save);
  await page.reload();
  const modal = page.locator('[data-role="story.save-corrupt"]');
  await expect(modal).toBeVisible();
  await expect(dialogue(page)).toHaveCount(0); // no prologue while the save is unreadable
  await page.locator('[data-role="story.keep-corrupt"]').click();
  expect(await page.evaluate((key) => window.localStorage.getItem(key), save)).toBe("{broken");
  await page.reload();
  await page.locator('[data-role="story.start-fresh"]').click();
  await expect(modal).toHaveCount(0);
  expect(await page.evaluate((key) => window.localStorage.getItem(`${key}.corrupt`), save)).toBe("{broken");
  await expect(dialogue(page)).toBeVisible(); // fresh story: the prologue starts
});

test("a failing save is reported on screen and the action is undone", async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  const save = `e2e-savefail-${Date.now()}`;
  await page.goto(url(save));
  await page.getByRole("button", { name: "あとで読む" }).click();
  await page.evaluate(() => {
    const original = Storage.prototype.setItem;
    Storage.prototype.setItem = function failing() {
      throw new Error("quota_exceeded");
    };
    (window as unknown as { __restore: () => void }).__restore = () => {
      Storage.prototype.setItem = original;
    };
  });
  await page.locator('[data-region-id="region.aoko"]').click();
  await page.locator('[data-role="map.detail"] button', { hasText: "訪れる" }).click();
  await expect(page.locator('[data-role="story.save-error"]')).toBeVisible();
  await expect(page.getByText("訪問 0/5")).toBeVisible(); // rolled back
  await page.evaluate(() => (window as unknown as { __restore: () => void }).__restore());
  await page.locator('[data-role="story.save-error"] button').click();
  await page.locator('[data-role="map.detail"] button', { hasText: "訪れる" }).click();
  await expect(page.getByText("訪問 1/5")).toBeVisible();
});

test("an event that needs cooking routes to the kitchen instead of silently doing nothing; with the result it plays and completes", async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  const save = `e2e-objective-${Date.now()}`;
  // Seed a real save where every event except the cooking/contest ones is already completed.
  await page.goto(url(save));
  await page.getByRole("button", { name: "あとで読む" }).click();
  const events = await page.evaluate(async () => (await (await fetch("/data/events/story-events.json")).json()).events as { id: string; objective: { type: string } }[]);
  const done = events.filter((e) => e.objective.type === "dialogue_complete").map((e) => e.id);
  await page.evaluate(([key, ids]) => {
    window.localStorage.setItem(key as string, JSON.stringify({ schemaVersion: 1, state: { completedEventIds: ids, unlockedIngredientIds: [], unlockedTechniqueIds: [], flags: [], money: 0, visitedRegions: {} } }));
  }, [save, done] as const);

  await page.goto(url(save));
  await page.locator('[data-region-id="region.aoko"]').click();
  const objectiveButton = page.locator('[data-role="map.detail"] button', { hasText: "大会へ" }); // first open event is the contest (FIN002)
  await expect(objectiveButton).toBeVisible();
  await objectiveButton.click();
  await expect(page.locator('[data-role="story.objective-hint"]')).toBeVisible();
  await expect(dialogue(page)).toHaveCount(0); // no dialogue that would end with nothing recorded
  await expect(page.locator('[data-role="map.objective-tag"]').first()).toBeVisible();

  // with the cooking result supplied by the game, the same event plays and completes
  const before = await page.locator('[data-role="map.events"]').innerText();
  await page.goto(url(save, "&recipeDone=tech.roast_onion,tech.sea_stock,tech.salt_balance,tech.clear_stock&contestDone=contest.five_land"));
  await page.locator('[data-region-id="region.aoko"]').click();
  await page.locator('[data-role="map.detail"] button', { hasText: /^イベント$/ }).click();
  await expect(dialogue(page)).toBeVisible();
  await readToEnd(page);
  const after = await page.locator('[data-role="map.events"]').innerText();
  expect(after).not.toBe(before);
});

test("seasonal events appear only while running and can be joined again the next year", async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  const save = `e2e-seasonal-${Date.now()}`;
  await page.goto(url(save));
  await page.getByRole("button", { name: "あとで読む" }).click();
  const events = await page.evaluate(async () => (await (await fetch("/data/events/story-events.json")).json()).events as { id: string; objective: { type: string }; repeat: { mode: string } }[]);
  const done = events.filter((e) => e.objective.type === "dialogue_complete" && e.repeat.mode === "once").map((e) => e.id);
  await page.evaluate(([key, ids]) => {
    window.localStorage.setItem(key as string, JSON.stringify({ schemaVersion: 1, state: { completedEventIds: ids, unlockedIngredientIds: [], unlockedTechniqueIds: [], flags: [], money: 0, visitedRegions: {} } }));
  }, [save, done] as const);

  const titles = await page.evaluate(async () => (await (await fetch("/locales/ja/story.json")).json()) as Record<string, string>);
  const spring = titles["story.SEA001.title"]!;
  const summer = titles["story.SEA002.title"]!;
  const eventsPanel = page.locator('[data-role="map.events"]');
  const open = async (day: number) => {
    await page.goto(url(save, `&day=${day}`));
    await page.locator('[data-region-id="region.shionagi"]').click();
  };

  // spring (day 1): the spring event is listed and playable; the summer event is not listed
  await open(1);
  await expect(eventsPanel).toContainText(spring);
  await expect(eventsPanel).not.toContainText(summer);
  await page.locator('[data-role="map.detail"] button', { hasText: /^イベント$/ }).click();
  await readToEnd(page);
  await expect(eventsPanel.locator("li", { hasText: spring })).toHaveAttribute("data-status", "complete");

  // summer (day 31): the spring event is gone, the summer one is listed
  await open(31);
  await expect(eventsPanel).toContainText(summer);
  await expect(eventsPanel).not.toContainText(spring);

  // next spring (day 121): last year's participation does not block this year's occurrence
  await open(121);
  await expect(eventsPanel.locator("li", { hasText: spring })).toHaveAttribute("data-status", "available");
  await page.locator('[data-role="map.detail"] button', { hasText: /^イベント$/ }).click();
  await expect(dialogue(page)).toBeVisible();
  await readToEnd(page);
  await expect(eventsPanel.locator("li", { hasText: spring })).toHaveAttribute("data-status", "complete");
});

test("regions can be chosen from the keyboard alone", async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.goto(url(`e2e-kbd-${Date.now()}`));
  await expect(dialogue(page)).toBeVisible();
  await readToEnd(page);
  const region = page.locator('[data-role="map.five"] [role="button"][aria-label]').first();
  await region.focus();
  await page.keyboard.press("Enter");
  await expect(region).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator('[data-role="map.detail"]')).toBeVisible();
});
