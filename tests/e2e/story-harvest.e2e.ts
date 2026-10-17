import { expect, test } from "@playwright/test";

test("Story prologue requires harvest success and saves both three-pack rewards once", async ({ page }) => {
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
  expect(await read()).toEqual(before);
  await scene.getByRole("button", { name: "再挑戦", exact: true }).click();
  for (let hit = 0; hit < 3; hit++) {
    await page.clock.runFor(625);
    await scene.getByRole("button", { name: "収穫", exact: true }).click();
  }
  expect(await read()).toEqual(before);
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
  await page.reload();
  expect((await read()).state.inventory.quantities).toEqual(second.state.inventory.quantities);
});
