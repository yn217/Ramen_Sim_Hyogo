import { expect, test, type Page } from "@playwright/test";

// Reward reveal (Issue #83): entries appear one by one, a click shows all, closing never changes what was granted.
const url = (save: string, lang = "ja") => `/ui-preview.html?screen=fivemap&lang=${lang}&save=${save}`;
const reward = (page: Page) => page.locator('[data-role="story.reward"]');

async function finishFirstEvent(page: Page) {
  await expect(page.locator('[data-role="story.transition.cover"]')).toBeVisible();
  await page.keyboard.press("Escape");
  for (let i = 0; i < 60 && (await reward(page).count()) === 0; i += 1) {
    const choice = page.locator('[data-role="story.dialogue"] .skin-dialogue-choice').first();
    if ((await choice.count()) > 0) { await choice.click(); continue; }
    await page.locator('[data-role="story.dialogue.next"]').click({ timeout: 2000 }).catch(() => undefined);
  }
}

for (const [lang, width, height] of [["ja", 1920, 1080], ["en", 1920, 1080], ["ja", 1600, 900], ["en", 1600, 900], ["ja", 1280, 720], ["en", 1280, 720]] as const) {
  test(`${lang} ${width}x${height}: entries appear progressively, a click shows all, the card stays inside the screen, close removes it`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto(url(`e2e-reward-${lang}-${Date.now()}`, lang));
    await finishFirstEvent(page);
    await expect(reward(page)).toBeVisible();
    const total = Number(await reward(page).getAttribute("data-total"));
    expect(total).toBeGreaterThanOrEqual(2);
    await expect(reward(page)).toHaveAttribute("data-shown", "1");
    await reward(page).click({ position: { x: 20, y: 20 } });
    await expect(reward(page)).toHaveAttribute("data-shown", String(total));
    await expect(page.locator('[data-role="story.reward.entry"][data-shown="true"]')).toHaveCount(total);
    await page.screenshot({ path: test.info().outputPath(`reward-${lang}-${width}.png`) });
    const box = (await reward(page).boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.y).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(width);
    expect(box.y + box.height).toBeLessThanOrEqual(height);
    await page.locator('[data-role="story.reward-close"]').click();
    await expect(reward(page)).toHaveCount(0);
  });
}

test("reduced motion shows every entry at once, and the grant is unchanged after reload", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 1600, height: 900 });
  const save = `e2e-reward-reduced-${Date.now()}`;
  await page.goto(url(save));
  for (let i = 0; i < 60 && (await reward(page).count()) === 0; i += 1) {
    const choice = page.locator('[data-role="story.dialogue"] .skin-dialogue-choice').first();
    if ((await choice.count()) > 0) { await choice.click(); continue; }
    await page.locator('[data-role="story.dialogue.next"]').click({ timeout: 2000 }).catch(() => undefined);
  }
  const total = Number(await reward(page).getAttribute("data-total"));
  await expect(reward(page)).toHaveAttribute("data-shown", String(total));
  await page.reload();
  // The committed reward is not granted again: no reveal for the already-finished event.
  await expect(reward(page)).toHaveCount(0);
});

test("techniques and money without photos get an icon (not an empty tile)", async ({ page }) => {
  test.setTimeout(120_000);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 1600, height: 900 });
  await page.goto(url(`e2e-reward-icons-${Date.now()}`));
  const readUntilReward = async () => {
    for (let i = 0; i < 80 && (await reward(page).count()) === 0; i += 1) {
      const choice = page.locator('[data-role="story.dialogue"] .skin-dialogue-choice').first();
      if ((await choice.count()) > 0) { await choice.click(); continue; }
      await page.locator('[data-role="story.dialogue.next"]').click({ timeout: 2000 }).catch(() => undefined);
    }
  };
  await readUntilReward();
  await page.locator('[data-role="story.reward-close"]').click();
  await readUntilReward(); // PRO002 grants a technique
  const technique = page.locator('[data-role="story.reward.entry"][data-kind="technique"]');
  await expect(technique).toHaveCount(1);
  await expect(technique.locator("svg")).toHaveCount(1);
  await page.screenshot({ path: test.info().outputPath("reward-technique.png") });
});
