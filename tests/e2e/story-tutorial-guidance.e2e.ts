import { expect, test, type Page } from "@playwright/test";

const dialogue = (page: Page) => page.locator('[data-role="story.dialogue"]');

test("story tutorial guides the prologue without blocking dialogue controls and saves the committed event", async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 900 });
  await page.goto("/");
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.getByRole("button", { name: /ストーリーを始める|ストーリーを選ぶ/ }).click();

  const tutorial = page.locator('[data-role="kitchen-tutorial"]');
  await expect(dialogue(page)).toBeVisible();
  await expect(tutorial.locator(".kt-progress")).toHaveText("1 / 5");
  await expect(tutorial.locator(".kt-text")).toContainText("会話を読み進めて");

  for (let step = 0; step < 80; step += 1) {
    const prologueCommitted = await page.evaluate(() => {
      const raw = localStorage.getItem("ramen-sim-hyogo:game:story-slot-1");
      const state = raw ? JSON.parse(raw).state : undefined;
      return state?.storyProgress?.completedEventIds?.includes("PRO001") ?? false;
    });
    if (prologueCommitted) break;
    if ((await dialogue(page).count()) === 0) break;
    const choice = page.locator('[data-role="story.dialogue"] .skin-dialogue-choice').first();
    if (await choice.count()) { await choice.click(); continue; }
    const next = page.locator('[data-role="story.dialogue.next"]');
    if (await next.count()) await next.click();
  }
  await expect.poll(() => page.evaluate(() => {
    const raw = localStorage.getItem("ramen-sim-hyogo:game:story-slot-1");
    const state = raw ? JSON.parse(raw).state : undefined;
    return {
      events: state?.storyProgress?.completedEventIds ?? [],
      steps: state?.tutorialProgress?.completedStepIds ?? [],
    };
  })).toMatchObject({ events: expect.arrayContaining(["PRO001"]), steps: expect.arrayContaining(["TUT01_PROLOGUE"]) });
  await expect(page.locator('[data-role="map.five"]')).toBeVisible();
});
