import { expect, test } from "@playwright/test";

test("Story prologue requires harvest success and saves both three-pack rewards once", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(`http://127.0.0.1:${process.env["PW_DEV_PORT"] ?? 5198}/`);
  await page.getByRole("button", { name: /ストーリーを始める|ストーリーを選ぶ/ }).click();
  const dialogue = page.locator('[data-role="story.dialogue"]');
  await expect(dialogue).toBeVisible();
  for (let step = 0; step < 40 && await dialogue.count(); step++) {
    const choice = dialogue.locator(".skin-dialogue-choice").first();
    if (await choice.count()) await choice.click();
    else await page.locator('[data-role="story.dialogue.next"]').click();
  }
  const scene = page.locator("section", { has: page.getByRole("heading", { name: "収穫タイミング", exact: true }) });
  await expect(scene).toBeVisible();
  await expect(scene.getByRole("button", { name: "開始", exact: true })).toBeEnabled();
  const read = () => page.evaluate(() => JSON.parse(localStorage.getItem("ramen-sim-hyogo:game:story-slot-1") ?? "null"));
  const before = await read();
  expect(before?.state.storyProgress?.completedEventIds ?? []).not.toContain("PRO001");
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
  await scene.getByRole("button", { name: "獲得を確定", exact: true }).click();
  await expect(scene).toHaveCount(0);
  const saved = await read();
  expect(saved.state.inventory.quantities).toMatchObject({ "ingredient.chicken_bones": 3, "ingredient.noodles": 3 });
  expect(saved.state.storyProgress.completedEventIds).toContain("PRO001");
  await page.reload();
  expect((await read()).state.inventory.quantities).toEqual(saved.state.inventory.quantities);
});
