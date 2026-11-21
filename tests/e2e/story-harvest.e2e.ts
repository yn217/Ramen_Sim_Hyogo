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
  const acquisitionChoice = page.locator('[data-role="story.acquisition-choice"]');
  const scene = page.locator("section", { has: page.getByRole("heading", { name: "収穫タイミング", exact: true }) });
  const readDialogue = async () => {
    for (let step = 0; step < 50 && await dialogue.count(); step++) {
      if (await acquisitionChoice.isVisible().catch(() => false)) {
        await acquisitionChoice.getByRole("button", { name: "今回は進む", exact: true }).click();
        continue;
      }
      const choice = dialogue.locator(".skin-dialogue-choice").first();
      if (await choice.count()) await choice.click();
      else await page.locator('[data-role="story.dialogue.next"]').click();
    }
    if (await acquisitionChoice.isVisible().catch(() => false)) {
      await acquisitionChoice.getByRole("button", { name: "今回は進む", exact: true }).click();
    }
  };
  for (let step = 0; step < 60 && !(await scene.count()); step++) {
    if (await acquisitionChoice.isVisible().catch(() => false)) {
      await acquisitionChoice.getByRole("button", { name: "ミニゲームに挑戦", exact: true }).click();
      continue;
    }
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
  const rewardClose = page.locator('[data-role="story.reward-close"]');
  if (await rewardClose.isVisible().catch(() => false)) await rewardClose.click();

  // Skipping the acquisition games must still allow the normal Story cooking route and stock rescue.
  const kitchen = page.locator("main.kitchen-screen");
  for (let attempt = 0; attempt < 12 && !(await kitchen.count()); attempt++) {
    await page.locator('[data-region-id="region.aoko"]').click();
    const challenge = page.locator('[data-role="map.detail"] button', { hasText: /^イベント$|料理で挑戦|大会へ/ }).first();
    await challenge.click();
    await readDialogue();
  }
  await expect(kitchen).toBeVisible();
  await page.locator('.mock-nav-item[data-id="shop"]').click();
  await expect(page.locator('[data-role="story.shop"]')).toBeVisible();
  const rescuedNoodles = page.locator('[data-ingredient="ingredient.noodles"]');
  await expect(rescuedNoodles).toHaveAttribute("data-owned", "0");
  await page.locator('[data-role="story.rescue"]').click();
  await expect(rescuedNoodles).toHaveAttribute("data-owned", "1");
  await page.locator('[data-role="story.shop-close"]').click();
  await expect(page.locator(".kitchen-taste")).toBeEnabled();
  await page.locator(".kitchen-taste").click();
  await page.locator('[data-role="tasting.skip"]').click();
  await page.locator('[data-role="tasting.back"]').click();
  await page.locator('.mock-nav-item[data-id="shop"]').click();
  await expect(rescuedNoodles).toHaveAttribute("data-owned", "0");
  await page.locator('[data-role="story.shop-close"]').click();

  await page.getByRole("button", { name: "← マップへ戻る", exact: true }).click();
  const retryBaseline = await read();
  const retryEventId = retryBaseline.state.storyPendingAcquisitionEventIds.at(-1);
  const retryMapping = acquisitionData.events.find(({ eventId }) => eventId === retryEventId);
  expect(retryMapping).toBeDefined();
  await page.locator('[data-role="story.acquisition-retry"]').getByRole("button", { name: "獲得イベントに再挑戦", exact: true }).click();
  await expect(dialogue).toBeVisible();
  for (let step = 0; step < 60 && !(await scene.count()); step++) {
    if (await acquisitionChoice.isVisible().catch(() => false)) {
      await acquisitionChoice.getByRole("button", { name: "ミニゲームに挑戦", exact: true }).click();
      continue;
    }
    const choice = dialogue.locator(".skin-dialogue-choice").first();
    if (await choice.count()) await choice.click();
    else await page.locator('[data-role="story.dialogue.next"]').click();
  }
  await expect(scene).toBeVisible();
  expect(await read()).toEqual(retryBaseline);

  await page.clock.install();
  await page.clock.pauseAt(new Date(Date.now() + 60_000));
  await scene.getByRole("button", { name: "開始", exact: true }).click();
  await scene.getByRole("button", { name: "収穫", exact: true }).click();
  await expect(scene.locator('[data-role="harvest.koharu-reaction"]')).toHaveText(/\S/);
  expect(await read()).toEqual(retryBaseline);
  await scene.getByRole("button", { name: "再挑戦", exact: true }).click();
  for (let hit = 0; hit < 3; hit++) {
    await page.clock.runFor(625);
    await scene.getByRole("button", { name: "収穫", exact: true }).click();
  }
  expect(await read()).toEqual(retryBaseline);
  await scene.getByRole("button", { name: "獲得を確定", exact: true }).click();
  await expect(scene).toHaveCount(0);
  const saved = await read();
  expect(saved.state.storyProgress.completedEventIds).toContain(retryEventId);
  for (const [ingredientId, quantity] of Object.entries(retryMapping!.initialStock)) {
    expect(saved.state.inventory.quantities[ingredientId]).toBe((retryBaseline.state.inventory.quantities[ingredientId] ?? 0) + quantity);
  }
});

test("Story prologue continues when optional harvest games are skipped and rewards can be claimed later", async ({ page }) => {
  test.setTimeout(60_000);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto("/");
  await page.getByRole("button", { name: /ストーリーを始める|ストーリーを選ぶ/ }).click();
  const dialogue = page.locator('[data-role="story.dialogue"]');
  const acquisitionChoice = page.locator('[data-role="story.acquisition-choice"]');
  const scene = page.locator("section", { has: page.getByRole("heading", { name: "収穫タイミング", exact: true }) });
  const readDialogue = async () => {
    for (let step = 0; step < 50 && await dialogue.count(); step++) {
      const choice = dialogue.locator(".skin-dialogue-choice").first();
      if (await choice.count()) await choice.click();
      else await page.locator('[data-role="story.dialogue.next"]').click();
    }
  };
  const read = () => page.evaluate(() => JSON.parse(localStorage.getItem("ramen-sim-hyogo:game:story-slot-1") ?? "null"));

  for (const eventId of ["PRO001", "PRO002"]) {
    await expect(dialogue).toBeVisible();
    await readDialogue();
    await expect(acquisitionChoice).toBeVisible();
    const saved = await read();
    expect(saved.state.storyProgress.completedEventIds).toContain(eventId);
    expect(saved.state.storyProgress.unlockedIngredientIds.length).toBeGreaterThan(0);
    await acquisitionChoice.getByRole("button", { name: "今回は進む", exact: true }).click();
  }

  await expect(dialogue).toBeVisible(); // PRO003 continues without either harvest result.
  await readDialogue();
  await expect(page.locator('[data-role="map.five"]')).toBeVisible();
  expect((await read()).state.storyProgress.completedEventIds).toEqual(expect.arrayContaining(["PRO001", "PRO002", "PRO003"]));
  expect((await read()).state.storyProgress.flags).toContain("flag.regions_open");
  expect((await read()).state.storyPendingAcquisitionEventIds).toEqual(["PRO001", "PRO002"]);

  // The retry queue belongs to the saved Story slot, not the mounted map component.
  await page.reload();
  await page.getByRole("button", { name: /ストーリーを選ぶ/ }).click();
  await page.getByRole("button", { name: "続きから" }).click();
  await expect(page.locator('[data-role="map.five"]')).toBeVisible();
  await expect(page.locator('[data-role="story.acquisition-retry"]')).toBeVisible();
  expect((await read()).state.storyPendingAcquisitionEventIds).toEqual(["PRO001", "PRO002"]);

  const rewardClose = page.locator('[data-role="story.reward-close"]');
  if (await rewardClose.isVisible().catch(() => false)) await rewardClose.click();
  await page.locator('[data-role="story.acquisition-retry"]').getByRole("button", { name: "獲得イベントに再挑戦", exact: true }).click();
  await expect(dialogue).toBeVisible();
  await readDialogue();
  await expect(acquisitionChoice).toBeVisible();
  await acquisitionChoice.getByRole("button", { name: "ミニゲームに挑戦", exact: true }).click();
  await expect(scene).toBeVisible();
  await page.clock.install();
  await page.clock.pauseAt(new Date(Date.now() + 60_000));
  await scene.getByRole("button", { name: "開始", exact: true }).click();
  for (let hit = 0; hit < 3; hit++) {
    await page.clock.runFor(625);
    await scene.getByRole("button", { name: "収穫", exact: true }).click();
  }
  await scene.getByRole("button", { name: "獲得を確定", exact: true }).click();
  const awarded = await read();
  expect(awarded.state.inventory.quantities).toMatchObject({ "ingredient.egg": 3, "ingredient.scallion": 3 });
  expect(awarded.state.storyProgress.flags).toContain("flag.regions_open");
  const nextRewardClose = page.locator('[data-role="story.reward-close"]');
  if (await nextRewardClose.isVisible().catch(() => false)) await nextRewardClose.click();

  // Claiming the later skipped event must leave the earlier skipped event available.
  const retryEarlier = page.locator('[data-role="story.acquisition-retry"]');
  await expect(retryEarlier).toBeVisible();
  await retryEarlier.getByRole("button", { name: "獲得イベントに再挑戦", exact: true }).click();
  await expect(dialogue).toBeVisible();
  await readDialogue();
  await expect(acquisitionChoice).toBeVisible();
  await acquisitionChoice.getByRole("button", { name: "ミニゲームに挑戦", exact: true }).click();
  await expect(scene).toBeVisible();
  await scene.getByRole("button", { name: "開始", exact: true }).click();
  for (let hit = 0; hit < 3; hit++) {
    await page.clock.runFor(625);
    await scene.getByRole("button", { name: "収穫", exact: true }).click();
  }
  await scene.getByRole("button", { name: "獲得を確定", exact: true }).click();
  expect((await read()).state.inventory.quantities).toMatchObject({ "ingredient.chicken_bones": 3, "ingredient.noodles": 3 });
  expect((await read()).state.storyPendingAcquisitionEventIds).toEqual([]);
});

test("an unknown pending acquisition id does not hide an earlier valid retry", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const legacyKey = "ramen-sim.story-map.v1:slot1";
  const priorProgress = {
    completedEventIds: ["PRO001", "PRO002", "PRO003"],
    unlockedIngredientIds: ["ingredient.chicken_bones", "ingredient.noodles", "ingredient.egg", "ingredient.scallion"],
    unlockedTechniqueIds: [], flags: ["flag.regions_open"], money: 100,
    occurrenceHistory: ["PRO001:once", "PRO002:once", "PRO003:once"],
    ingredientUnlockGameDays: {}, techniqueUnlockGameDays: {}, visitedRegions: {},
  };
  await page.addInitScript(({ key, state }) => localStorage.setItem(key, JSON.stringify({ schemaVersion: 1, state })), { key: legacyKey, state: priorProgress });
  await page.goto("/");
  await page.getByRole("button", { name: /ストーリーを選ぶ/ }).click();
  await page.getByRole("button", { name: "続きから" }).click();
  await expect(page.locator('[data-role="map.five"]')).toBeVisible();

  const saveKey = "ramen-sim-hyogo:game:story-slot-1";
  await page.evaluate(({ key }) => {
    const raw = localStorage.getItem(key);
    if (!raw) throw new Error("story save missing");
    const record = JSON.parse(raw);
    record.state.storyPendingAcquisitionEventIds = ["PRO001", "UNKNOWN_EVENT"];
    localStorage.setItem(key, JSON.stringify(record));
  }, { key: saveKey });
  await page.reload();
  await page.getByRole("button", { name: /ストーリーを選ぶ/ }).click();
  await page.getByRole("button", { name: "続きから" }).click();

  const retry = page.locator('[data-role="story.acquisition-retry"]');
  await expect(retry).toBeVisible();
  await expect(retry.locator('[data-role="story.acquisition-retry-warning"]')).toBeVisible();
  await expect(retry.getByRole("button", { name: "獲得イベントに再挑戦", exact: true })).toBeEnabled();
  const saved = await page.evaluate(({ key }) => JSON.parse(localStorage.getItem(key) ?? "null"), { key: saveKey });
  expect(saved.state.storyPendingAcquisitionEventIds).toEqual(["PRO001", "UNKNOWN_EVENT"]);

  await retry.getByRole("button", { name: "獲得イベントに再挑戦", exact: true }).click();
  await expect(page.locator('[data-role="story.dialogue"]')).toBeVisible();
  for (let step = 0; step < 50 && await page.locator('[data-role="story.dialogue"]').count(); step++) {
    const dialogue = page.locator('[data-role="story.dialogue"]');
    const choice = dialogue.locator(".skin-dialogue-choice").first();
    if (await choice.count()) await choice.click();
    else await page.locator('[data-role="story.dialogue.next"]').click();
  }
  await expect(page.locator('[data-role="story.acquisition-choice"]')).toBeVisible();
  await expect(page.locator('[data-role="story.acquisition-choice"]')).toContainText("鶏ガラ");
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
    const acquisitionChoice = page.locator('[data-role="story.acquisition-choice"]');
    const scene = page.locator("section", { has: page.getByRole("heading", { name: "収穫タイミング", exact: true }) });
    for (let step = 0; step < 80 && !(await scene.count()); step++) {
      if (await acquisitionChoice.isVisible().catch(() => false)) {
        await acquisitionChoice.getByRole("button", { name: "ミニゲームに挑戦", exact: true }).click();
        continue;
      }
      const choice = dialogue.locator(".skin-dialogue-choice").first();
      if (await choice.count()) await choice.click();
      else await page.locator('[data-role="story.dialogue.next"]').click();
    }
    await expect(scene).toBeVisible();
    await expect(scene.locator('[data-role="harvest.acquisition-summary"]')).toContainText("× 3");
    const afterNarrative = await read();
    expect(afterNarrative.state.storyProgress.completedEventIds).toContain(mapping.eventId);
    for (const [ingredientId] of Object.entries(mapping.initialStock)) {
      expect(afterNarrative.state.inventory.quantities[ingredientId] ?? 0).toBe(before.state.inventory.quantities[ingredientId] ?? 0);
      expect(afterNarrative.state.storyProgress.unlockedIngredientIds).toContain(ingredientId);
    }

    await page.clock.install();
    await page.clock.pauseAt(new Date(Date.now() + 60_000));
    await scene.getByRole("button", { name: "開始", exact: true }).click();
    await scene.getByRole("button", { name: "収穫", exact: true }).click();
    await expect(scene.getByRole("button", { name: "再挑戦", exact: true })).toBeVisible();
    expect(await read()).toEqual(afterNarrative);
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
    const acquisitionChoice = page.locator('[data-role="story.acquisition-choice"]');
    const scene = page.locator("section", { has: page.getByRole("heading", { name: "Harvest timing", exact: true }) });
    await expect(dialogue).toBeVisible();
    for (let step = 0; step < 40; step++) {
      if (await scene.isVisible().catch(() => false)) break;
      if (await acquisitionChoice.isVisible().catch(() => false)) {
        await acquisitionChoice.getByRole("button", { name: "Play mini-game", exact: true }).click();
        continue;
      }
      if (!await dialogue.isVisible().catch(() => false)) break;
      const choice = dialogue.locator(".skin-dialogue-choice").first();
      if (await choice.count()) await choice.click();
      else {
        const next = page.locator('[data-role="story.dialogue.next"]');
        if (!await next.isVisible().catch(() => false)) break;
        await next.click();
      }
    }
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
