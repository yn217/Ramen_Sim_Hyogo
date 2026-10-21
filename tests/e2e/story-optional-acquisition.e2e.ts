import { expect, test } from "@playwright/test";

const dialogue = (page: import("@playwright/test").Page) => page.locator('[data-role="story.dialogue"]');
const scene = (page: import("@playwright/test").Page) => page.locator("section", { has: page.getByRole("heading", { name: "収穫タイミング", exact: true }) });

test("story prologue continues when optional acquisition games are skipped and rewards can be claimed later", async ({ page }) => {
  test.setTimeout(60_000);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto("/");
  await page.getByRole("button", { name: /ストーリーを始める|ストーリーを選ぶ/ }).click();
  const readDialogue = async () => {
    for (let step = 0; step < 50 && await dialogue(page).count(); step++) {
      const choice = dialogue(page).locator(".skin-dialogue-choice").first();
      if (await choice.count()) await choice.click();
      else await page.locator('[data-role="story.dialogue.next"]').click();
    }
  };
  const read = () => page.evaluate(() => JSON.parse(localStorage.getItem("ramen-sim-hyogo:game:story-slot-1") ?? "null"));

  for (const eventId of ["PRO001", "PRO002"]) {
    await expect(dialogue(page)).toBeVisible();
    await readDialogue();
    await expect(scene(page)).toBeVisible();
    const saved = await read();
    expect(saved.state.storyProgress.completedEventIds).toContain(eventId);
    expect(saved.state.storyProgress.unlockedIngredientIds).toHaveLength(0);
    await scene(page).getByRole("button", { name: "戻る", exact: true }).click();
  }

  await expect(dialogue(page)).toBeVisible(); // PRO003 follows without either harvest result.
  await readDialogue();
  await expect(page.locator('[data-role="map.five"]')).toBeVisible();
  expect((await read()).state.storyProgress.completedEventIds).toEqual(expect.arrayContaining(["PRO001", "PRO002", "PRO003"]));
  expect((await read()).state.storyProgress.flags).toContain("flag.regions_open");

  const rewardClose = page.locator('[data-role="story.reward-close"]');
  if (await rewardClose.isVisible().catch(() => false)) await rewardClose.click();
  await page.locator('[data-role="story.acquisition-retry"]').getByRole("button", { name: "獲得イベントに再挑戦", exact: true }).click();
  await expect(dialogue(page)).toBeVisible();
  await readDialogue();
  await expect(scene(page)).toBeVisible();
  await page.clock.install();
  await page.clock.pauseAt(new Date());
  await scene(page).getByRole("button", { name: "開始", exact: true }).click();
  for (let hit = 0; hit < 3; hit++) {
    await page.clock.runFor(625);
    await scene(page).getByRole("button", { name: "収穫", exact: true }).click();
  }
  await scene(page).getByRole("button", { name: "獲得を確定", exact: true }).click();
  const awarded = await read();
  expect(awarded.state.inventory.quantities).toMatchObject({ "ingredient.egg": 3, "ingredient.scallion": 3 });
  expect(awarded.state.storyProgress.flags).toContain("flag.regions_open");
});
