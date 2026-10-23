import { expect, test, type Page } from "@playwright/test";

const dialogue = (page: Page) => page.locator('[data-role="story.dialogue"]');

async function readDialogueToEnd(page: Page): Promise<void> {
  let idleSince = 0;
  for (let step = 0; step < 120; step += 1) {
    if (await dialogue(page).isVisible().catch(() => false)) {
      idleSince = 0;
      const choice = dialogue(page).locator(".skin-dialogue-choice").first();
      if (await choice.count()) { await choice.click(); continue; }
      await expect(dialogue(page).locator('.skin-dialogue[data-typing]')).toHaveAttribute("data-typing", "false");
      const next = page.locator('[data-role="story.dialogue.next"]');
      if (await next.isVisible().catch(() => false)) { await next.click({ timeout: 3_000 }); continue; }
      await page.waitForTimeout(100);
      continue;
    }
    const rewardClose = page.locator('[data-role="story.reward-close"]');
    if (await rewardClose.isVisible().catch(() => false)) { await rewardClose.click(); idleSince = 0; continue; }
    if (!idleSince) idleSince = Date.now();
    if (Date.now() - idleSince > 700) return;
    await page.waitForTimeout(100);
  }
}

async function closeRewardReveal(page: Page): Promise<void> {
  const close = page.locator('[data-role="story.reward-close"]');
  if (await close.isVisible().catch(() => false)) await close.click();
}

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

test("story tutorial follows cooking, tasting, then any-region visit through SAVE01", async ({ page }) => {
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 1600, height: 900 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.getByRole("button", { name: /ストーリーを始める|ストーリーを選ぶ/ }).click();
  await readDialogueToEnd(page);
  await expect(page.locator('[data-role="map.five"]')).toBeVisible();
  await closeRewardReveal(page);

  const kitchen = page.locator("main.kitchen-screen");
  for (let attempt = 0; attempt < 12 && !(await kitchen.count()); attempt += 1) {
    await page.locator('[data-region-id="region.aoko"]').click();
    await page.locator('[data-role="map.detail"] button', { hasText: /^イベント$|料理で挑戦|大会へ/ }).first().click();
    await readDialogueToEnd(page);
    await closeRewardReveal(page);
  }
  await expect(kitchen).toBeVisible();

  const tutorial = page.locator('[data-role="kitchen-tutorial"]');
  await expect(tutorial.locator(".kt-progress")).toHaveText("2 / 5");
  await page.getByRole("tab", { name: "スープ" }).click();
  const currentSoup = page.locator('[data-ingredient-id="ingredient.chicken_bones"]');
  if (await currentSoup.isVisible().catch(() => false)) await currentSoup.click();
  await expect(tutorial.locator(".kt-progress")).toHaveText("2 / 5");
  await tutorial.getByRole("button", { name: "スキップ" }).click();
  await expect(tutorial.locator(".kt-progress")).toHaveText("3 / 5");

  await page.locator('.mock-nav-item[data-id="shop"]').click();
  await expect(page.locator('[data-role="story.shop"]')).toBeVisible();
  await page.locator('[data-role="story.buy.ingredient.scallion"]').click();
  await page.locator('[data-role="story.shop-close"]').click();
  await page.getByRole("tab", { name: "具材" }).click();
  await page.locator('[data-role="kitchen.tabs"] button').first().waitFor();
  await page.locator('[data-ingredient-id="ingredient.scallion"]').click();
  await expect(tutorial.locator(".kt-progress")).toHaveText("4 / 5");

  await page.locator('.mock-nav-item[data-id="shop"]').click();
  await page.locator('[data-role="story.rescue"]').click();
  await page.locator('[data-role="story.shop-close"]').click();
  await expect(tutorial.locator(".kt-progress")).toHaveText("4 / 5");
  await page.locator(".kitchen-taste").click();
  await expect(page.locator('[data-role="tasting.skip"]')).toBeVisible();
  await page.locator('[data-role="tasting.skip"]').click();
  await page.locator('[data-role="tasting.back"]').click();

  await page.getByRole("button", { name: /マップへ戻る/ }).first().click();
  await expect(page.locator('[data-role="map.five"]')).toBeVisible();
  await expect(tutorial.locator(".kt-progress")).toHaveText("5 / 5");
  await expect(tutorial.locator(".kt-text")).toContainText("好きな地域");
  await page.locator('[data-region-id]').first().click();
  await page.locator('[data-role="map.detail"] button', { hasText: "訪れる" }).click();
  await expect.poll(() => page.evaluate(() => {
    const raw = localStorage.getItem("ramen-sim-hyogo:game:story-slot-1");
    const state = raw ? JSON.parse(raw).state : undefined;
    return state?.tutorialProgress?.completedStepIds ?? [];
  })).toContain("TUT01_EXPLORE");
  await expect(tutorial).toHaveCount(0);
});
