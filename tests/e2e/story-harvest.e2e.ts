import { expect, test } from "@playwright/test";
import storyEvents from "../../data/events/story-events.json" with { type: "json" };
import acquisitionData from "../../data/minigames/story-acquisitions.json" with { type: "json" };

const eventsById = new Map(storyEvents.events.map((event) => [event.id, event]));
const acquisitionMappings = acquisitionData.events.filter(({ eventId }) => !["PRO001", "PRO002", "AW001"].includes(eventId));

function completedPrerequisitesFor(eventId: string): Set<string> {
  const completed = new Set(["PRO001", "PRO002", "PRO003"]);
  const visit = (id: string): void => {
    if (completed.has(id)) return;
    completed.add(id);
    for (const prerequisite of eventsById.get(id)?.requiresCompleted ?? []) visit(prerequisite);
  };
  for (const prerequisite of eventsById.get(eventId)?.requiresCompleted ?? []) visit(prerequisite);
  return completed;
}

test("a later regional event grants narrative rewards immediately and ingredient stock only after optional harvest", async ({ page }) => {
  test.setTimeout(60_000);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 1600, height: 900 });
  const legacyKey = "ramen-sim.story-map.v1:slot1";
  const priorProgress = {
    completedEventIds: ["PRO001", "PRO002", "PRO003"],
    unlockedIngredientIds: ["ingredient.chicken_bones", "ingredient.noodles", "ingredient.egg", "ingredient.scallion"],
    unlockedTechniqueIds: [], flags: [], money: 100,
    occurrenceHistory: ["PRO001:once", "PRO002:once", "PRO003:once"],
    ingredientUnlockGameDays: {}, techniqueUnlockGameDays: {}, visitedRegions: {},
  };
  await page.addInitScript(({ key, state }) => localStorage.setItem(key, JSON.stringify({ schemaVersion: 1, state })), { key: legacyKey, state: priorProgress });
  await page.goto("/");
  await page.getByRole("button", { name: /ストーリーを選ぶ/ }).click();
  await page.getByRole("button", { name: "続きから" }).click();
  await page.locator('[data-region-id="region.shionagi"]').click();
  await page.locator('[data-role="map.detail"] button', { hasText: "訪れる" }).click();

  const read = () => page.evaluate(() => JSON.parse(localStorage.getItem("ramen-sim-hyogo:game:story-slot-1") ?? "null"));
  await page.locator('[data-event-id="AW001"]').click();
  const dialogue = page.locator('[data-role="story.dialogue"]');
  const scene = page.locator("section", { has: page.getByRole("heading", { name: "収穫タイミング", exact: true }) });
  for (let step = 0; step < 60 && !(await scene.count()); step++) {
    const choice = dialogue.locator(".skin-dialogue-choice").first();
    if (await choice.count()) await choice.click();
    else await page.locator('[data-role="story.dialogue.next"]').click();
  }
  await expect(scene).toBeVisible();
  const before = await read();
  expect(before.state.storyProgress.completedEventIds).toContain("AW001");
  expect(before.state.storyProgress.unlockedTechniqueIds).toContain("tech.roast_onion");
  expect(before.state.inventory.quantities["ingredient.onion"] ?? 0).toBe(0);
  await expect(scene).toHaveCSS("background-image", /bg017/);
  await page.screenshot({ path: "test-results/story-harvest-onion-bg017-1600x900.png" });
  await expect(scene.locator('[data-role="harvest.target"]')).toContainText("玉ねぎ");
  await expect(scene.locator('[data-role="harvest.acquisition-summary"]')).toContainText("玉ねぎ × 3");
  expect(await read()).toEqual(before);
  await scene.getByRole("button", { name: "戻る", exact: true }).click();
  await expect(page.locator('[data-role="story.acquisition-retry"]')).toBeVisible();
  await page.locator('[data-role="story.acquisition-retry"]').getByRole("button", { name: "獲得イベントに再挑戦", exact: true }).click();
  await expect(dialogue).toBeVisible();
  for (let step = 0; step < 60 && !(await scene.count()); step++) {
    const choice = dialogue.locator(".skin-dialogue-choice").first();
    if (await choice.count()) await choice.click();
    else await page.locator('[data-role="story.dialogue.next"]').click();
  }
  await expect(scene).toBeVisible();
  expect(await read()).toEqual(before);

  await page.clock.install();
  await page.clock.pauseAt(new Date(Date.now() + 60_000));
  await scene.getByRole("button", { name: "開始", exact: true }).click();
  await scene.getByRole("button", { name: "収穫", exact: true }).click();
  await expect(scene.locator('[data-role="harvest.koharu-reaction"]')).toContainText("玉ねぎ畑の風に惑わされちゃった");
  expect(await read()).toEqual(before);
  await scene.getByRole("button", { name: "再挑戦", exact: true }).click();
  for (let hit = 0; hit < 3; hit++) {
    await page.clock.runFor(625);
    await scene.getByRole("button", { name: "収穫", exact: true }).click();
  }
  expect(await read()).toEqual(before);
  await scene.getByRole("button", { name: "獲得を確定", exact: true }).click();
  await expect(scene).toHaveCount(0);
  const saved = await read();
  expect(saved.state.storyProgress.completedEventIds).toContain("AW001");
  expect(saved.state.storyProgress.unlockedIngredientIds).toContain("ingredient.onion");
  expect(saved.state.storyProgress.unlockedTechniqueIds).toContain("tech.roast_onion");
  expect(saved.state.inventory.quantities["ingredient.onion"]).toBe(3);
});

test("Story prologue requires harvest success and saves both three-pack rewards once", async ({ page }) => {
  test.setTimeout(60_000);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(`http://127.0.0.1:${process.env["PW_DEV_PORT"] ?? 5198}/`);
  await page.getByRole("button", { name: /ストーリーを始める|ストーリーを選ぶ/ }).click();
  const dialogue = page.locator('[data-role="story.dialogue"]');
  await expect(dialogue).toBeVisible();
  const readDialogue = async () => {
    for (let step = 0; step < 40 && await dialogue.count(); step++) {
      const choice = dialogue.locator(".skin-dialogue-choice").first();
      if (await choice.count()) await choice.click();
      else await page.locator('[data-role="story.dialogue.next"]').click();
    }
  };
  await readDialogue();
  const scene = page.locator("section", { has: page.getByRole("heading", { name: "収穫タイミング", exact: true }) });
  await expect(scene).toBeVisible();
  await expect(scene).toHaveAttribute("role", "dialog");
  await expect(scene).toHaveAttribute("aria-modal", "true");
  await expect(scene.locator('[data-role="harvest.target"]')).toContainText("鶏ガラ");
  await expect(scene.locator('[data-role="harvest.target-image"]')).toBeVisible();
  expect(await scene.locator('[data-role="harvest.target-image"]').evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0);
  await expect(scene.locator('[data-role="harvest.acquisition-summary"]')).toContainText("細麺 × 3");
  await page.keyboard.press("Shift+Tab");
  await expect(scene.getByRole("button", { name: "戻る", exact: true })).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(scene.getByRole("button", { name: "開始", exact: true })).toBeFocused();
  await expect(scene.getByRole("button", { name: "開始", exact: true })).toBeEnabled();
  const read = () => page.evaluate(() => JSON.parse(localStorage.getItem("ramen-sim-hyogo:game:story-slot-1") ?? "null"));
  const before = await read();
  expect(before?.state.storyProgress?.completedEventIds ?? []).not.toContain("PRO001");
  await scene.getByRole("button", { name: "戻る", exact: true }).click();
  expect(await read()).toEqual(before);
  await page.getByRole("button", { name: "プロローグを再開", exact: true }).click();
  await expect(dialogue).toBeVisible();
  await readDialogue();
  await expect(scene.getByRole("button", { name: "開始", exact: true })).toBeEnabled();
  await page.clock.install();
  await page.clock.pauseAt(new Date());
  await scene.getByRole("button", { name: "開始", exact: true }).click();
  await scene.getByRole("button", { name: "収穫", exact: true }).click();
  await expect(scene.getByRole("button", { name: "再挑戦", exact: true })).toBeVisible();
  await expect(scene.locator('[data-role="harvest.koharu-reaction"]')).toContainText("次は落ち着いて狙おう");
  expect(await read()).toEqual(before);
  await scene.getByRole("button", { name: "再挑戦", exact: true }).click();
  for (let hit = 0; hit < 2; hit++) {
    await page.clock.runFor(625);
    await scene.getByRole("button", { name: "収穫", exact: true }).click();
  }
  expect(await read()).toEqual(before);
  // An interrupted, partly successful attempt is session-local and must not survive a page reload as a reward.
  await page.reload();
  expect(await read()).toEqual(before);
  await page.getByRole("button", { name: /ストーリーを始める|ストーリーを選ぶ/ }).click();
  await expect(dialogue).toBeVisible();
  await readDialogue();
  await expect(scene.getByRole("button", { name: "開始", exact: true })).toBeEnabled();
  expect(await read()).toEqual(before);
  await scene.getByRole("button", { name: "開始", exact: true }).click();
  await page.clock.runFor(625);
  const harvestButton = scene.getByRole("button", { name: "収穫", exact: true });
  await harvestButton.focus();
  await page.keyboard.press("Space");
  await expect(scene.locator('[data-role="harvest.progress"]')).toContainText("成功 1 / 3");
  for (let hit = 1; hit < 3; hit++) {
    await page.clock.runFor(625);
    await harvestButton.click();
  }
  expect(await read()).toEqual(before);
  await expect(scene.locator('[data-role="harvest.koharu-reaction"]')).toContainText("これでだし作りに進めるよ");
  // Simulate a real storage write failure; the same completed attempt must remain retryable.
  await page.evaluate(() => {
    const original = Storage.prototype.setItem;
    Storage.prototype.setItem = function(key: string, value: string) {
      if (key === "ramen-sim-hyogo:game:story-slot-1") {
        Storage.prototype.setItem = original;
        throw new DOMException("Quota exceeded", "QuotaExceededError");
      }
      return original.call(this, key, value);
    };
  });
  await scene.getByRole("button", { name: "獲得を確定", exact: true }).click();
  await expect(scene.getByRole("button", { name: "保存を再試行", exact: true })).toBeVisible();
  expect(await read()).toEqual(before);
  await scene.getByRole("button", { name: "保存を再試行", exact: true }).click();
  await expect(scene).toHaveCount(0);
  const saved = await read();
  expect(saved.state.inventory.quantities).toMatchObject({ "ingredient.chicken_bones": 3, "ingredient.noodles": 3 });
  expect(saved.state.storyProgress.completedEventIds).toContain("PRO001");
  await page.locator('[data-role="story.reward"]').getByRole("button").click();
  await expect(dialogue).toBeVisible();
  await readDialogue();
  await expect(scene.getByRole("button", { name: "開始", exact: true })).toBeEnabled();
  await scene.getByRole("button", { name: "開始", exact: true }).click();
  for (let hit = 0; hit < 3; hit++) {
    await page.clock.runFor(625);
    await scene.getByRole("button", { name: "収穫", exact: true }).click();
  }
  await scene.getByRole("button", { name: "獲得を確定", exact: true }).click();
  await expect(scene).toHaveCount(0);
  const second = await read();
  expect(second.state.inventory.quantities).toMatchObject({
    "ingredient.chicken_bones": 3, "ingredient.noodles": 3,
    "ingredient.egg": 3, "ingredient.scallion": 3,
  });
  expect(second.state.storyProgress.completedEventIds).toContain("PRO002");

  // Continue from the awarded starter packs into the shared story cooking screen through a real recipe objective.
  await page.locator('[data-role="story.reward"]').getByRole("button").click();
  await expect(dialogue).toBeVisible();
  await readDialogue(); // PRO003
  await page.locator('[data-region-id="region.aoko"]').click();
  await page.locator('[data-role="map.detail"] button', { hasText: "訪れる" }).click();
  await page.locator('[data-event-id="COOK005"]').click();
  await expect(page.locator('[data-role="kitchen.sign"]')).toBeVisible();
  await expect(page.locator('[data-role="kitchen.hud-title"]')).toContainText("1日目");
  expect((await read()).state.inventory.quantities).toMatchObject({
    "ingredient.chicken_bones": 3, "ingredient.noodles": 3, "ingredient.scallion": 3,
  });
  await page.locator(".kitchen-taste").click();
  await expect(page.locator('[data-role="tasting.scene"]')).toBeVisible();
  await page.locator('[data-role="tasting.skip"]').click();
  await page.locator('[data-role="tasting.back"]').click();
  // The minigame uses a paused Playwright clock; advance the tasting exit timer too.
  await page.clock.runFor(1000);
  const tutorialSkip = page.getByRole("button", { name: "スキップ", exact: true });
  if (await tutorialSkip.isVisible().catch(() => false)) await tutorialSkip.click();
  await expect(page.locator('[data-role="kitchen.sign"]')).toBeVisible();
  await page.locator(".kitchen-save").click();
  await expect.poll(async () => (await read()).state.storyCooking?.lastEvaluation).not.toBeNull();
  const cookedRecord = await read();
  expect(cookedRecord.state.storyCooking.tastingHistory).toHaveLength(1);
  expect(cookedRecord.state.storyProgress.completedEventIds).toContain("PRO002");
  await page.reload();
  expect((await read()).state.inventory.quantities).toEqual(cookedRecord.state.inventory.quantities);
  expect((await read()).state.storyCooking.tastingHistory).toHaveLength(1);
  await page.getByRole("button", { name: /ストーリーを始める|ストーリーを選ぶ/ }).click();
  await page.getByRole("button", { name: "続きから" }).click();
  await expect(page.locator('[data-role="map.five"]')).toBeVisible();
  expect((await read()).state.storyCooking.tastingHistory).toHaveLength(1);
});

for (const mapping of acquisitionMappings) {
  const storyEvent = eventsById.get(mapping.eventId)!;
  test(`${mapping.eventId} commits its three-pack harvest through the Story map`, async ({ page }) => {
    test.setTimeout(60_000);
    await page.emulateMedia({ reducedMotion: "reduce" });
    const completedEventIds = completedPrerequisitesFor(mapping.eventId);
    const completedEvents = [...completedEventIds].map((id) => eventsById.get(id)).filter(Boolean);
    const priorProgress = {
      completedEventIds: [...completedEventIds],
      unlockedIngredientIds: [...new Set(completedEvents.flatMap((entry) => entry!.rewards.flatMap((reward) => reward.kind === "unlockIngredient" && "id" in reward ? [reward.id] : [])))],
      unlockedTechniqueIds: [...new Set(completedEvents.flatMap((entry) => entry!.rewards.flatMap((reward) => reward.kind === "unlockTechnique" ? [reward.id] : [])))],
      flags: [...new Set(completedEvents.flatMap((entry) => entry!.rewards.flatMap((reward) => reward.kind === "setFlag" ? [reward.id] : [])))],
      money: 100,
      occurrenceHistory: [...completedEventIds].map((id) => `${id}:once`),
      ingredientUnlockGameDays: {}, techniqueUnlockGameDays: {}, visitedRegions: {},
    };
    const legacyKey = "ramen-sim.story-map.v1:slot1";
    await page.addInitScript(({ key, state }) => localStorage.setItem(key, JSON.stringify({ schemaVersion: 1, state })), { key: legacyKey, state: priorProgress });
    await page.goto("/");
    await page.getByRole("button", { name: /ストーリーを選ぶ/ }).click();
    await page.getByRole("button", { name: "続きから" }).click();
    await page.locator(`[data-region-id="${storyEvent.regionId}"]`).click();
    await page.locator('[data-role="map.detail"] button', { hasText: "訪れる" }).click();

    const read = () => page.evaluate(() => JSON.parse(localStorage.getItem("ramen-sim-hyogo:game:story-slot-1") ?? "null"));
    const before = await read();
    const eventCard = page.locator(`[data-event-id="${mapping.eventId}"]`);
    await expect(eventCard).toBeVisible();
    await eventCard.click();
    const dialogue = page.locator('[data-role="story.dialogue"]');
    const scene = page.locator("section", { has: page.getByRole("heading", { name: "収穫タイミング", exact: true }) });
    for (let step = 0; step < 80 && !(await scene.count()); step++) {
      const choice = dialogue.locator(".skin-dialogue-choice").first();
      if (await choice.count()) await choice.click();
      else await page.locator('[data-role="story.dialogue.next"]').click();
    }
    await expect(scene).toBeVisible();
    await expect(scene.locator('[data-role="harvest.acquisition-summary"]')).toContainText("× 3");
    expect(await read()).toEqual(before);

    await page.clock.install();
    await page.clock.pauseAt(new Date());
    await scene.getByRole("button", { name: "開始", exact: true }).click();
    await scene.getByRole("button", { name: "収穫", exact: true }).click();
    await expect(scene.getByRole("button", { name: "再挑戦", exact: true })).toBeVisible();
    expect(await read()).toEqual(before);
    await scene.getByRole("button", { name: "再挑戦", exact: true }).click();
    for (let hit = 0; hit < 3; hit++) {
      await page.clock.runFor(625);
      await scene.getByRole("button", { name: "収穫", exact: true }).click();
    }
    await scene.getByRole("button", { name: "獲得を確定", exact: true }).click();
    await expect(scene).toHaveCount(0);
    const saved = await read();
    expect(saved.state.storyProgress.completedEventIds).toContain(mapping.eventId);
    for (const [ingredientId, quantity] of Object.entries(mapping.initialStock)) {
      expect(saved.state.storyProgress.unlockedIngredientIds).toContain(ingredientId);
      expect(saved.state.inventory.quantities[ingredientId]).toBe(quantity);
    }
    for (const reward of storyEvent.rewards) {
      if (reward.kind === "unlockTechnique") expect(saved.state.storyProgress.unlockedTechniqueIds).toContain(reward.id);
    }

    await page.reload();
    await page.getByRole("button", { name: /ストーリーを選ぶ/ }).click();
    await page.getByRole("button", { name: "続きから" }).click();
    const reloaded = await read();
    expect(reloaded.state.storyProgress.completedEventIds).toContain(mapping.eventId);
    for (const [ingredientId, quantity] of Object.entries(mapping.initialStock)) {
      expect(reloaded.state.inventory.quantities[ingredientId]).toBe(quantity);
    }
  });
}

for (const viewport of [
  { width: 1920, height: 1080 },
  { width: 1600, height: 900 },
  { width: 1280, height: 720 },
]) {
  test(`English acquisition scene remains operable at ${viewport.width}×${viewport.height}`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    await page.getByLabel("言語").selectOption("en");
    await page.getByRole("button", { name: /Begin Story|Choose Story/ }).click();
    const dialogue = page.locator('[data-role="story.dialogue"]');
    await expect(dialogue).toBeVisible();
    for (let step = 0; step < 40 && await dialogue.count(); step++) {
      const choice = dialogue.locator(".skin-dialogue-choice").first();
      if (await choice.count()) await choice.click();
      else {
        const next = page.locator('[data-role="story.dialogue.next"]');
        if (!await next.isVisible().catch(() => false)) break;
        await next.click();
      }
    }
    const scene = page.locator("section", { has: page.getByRole("heading", { name: "Harvest timing", exact: true }) });
    await expect(scene).toBeVisible();
    await expect(scene.locator('[data-role="harvest.target"]')).toContainText("Chicken Bones");
    await expect(scene.locator('[data-role="harvest.acquisition-summary"]')).toContainText("Thin Noodles × 3");
    await expect(scene.getByRole("button", { name: "Start", exact: true })).toBeEnabled();
    await expect(scene.getByRole("button", { name: "Back", exact: true })).toBeVisible();
    const visibleParts = [
      scene.locator('[data-role="harvest.acquisition-summary"]'),
      scene.getByRole("img", { name: "Moving triangle marker and central 25% success band" }),
      scene.getByRole("button", { name: "Start", exact: true }),
      scene.getByRole("button", { name: "Back", exact: true }),
    ];
    const boxes = await Promise.all(visibleParts.map((part) => part.boundingBox()));
    for (const box of boxes) {
      expect(box).not.toBeNull();
      expect(box!.x).toBeGreaterThanOrEqual(0);
      expect(box!.y).toBeGreaterThanOrEqual(0);
      expect(box!.x + box!.width).toBeLessThanOrEqual(viewport.width);
      expect(box!.y + box!.height).toBeLessThanOrEqual(viewport.height);
    }
  });
}
