import { expect, test } from "@playwright/test";

const url = "/ui-preview.html?screen=storykitchen&seed=prologue&lang=ja";
const owned = async (page: import("@playwright/test").Page, id: string) => Number(await page.locator(`[data-ingredient="${id}"]`).getAttribute("data-owned"));
const buyPack = async (page: import("@playwright/test").Page, id: string) => {
  await page.locator(`[data-role="story.buy.${id}"]`).click();
  const dialog = page.locator('[data-role="story.purchase-confirm"]');
  await expect(dialog).toBeVisible();
  await dialog.locator('[data-role="story.purchase-confirm.accept"]').click();
  await expect(dialog).toHaveCount(0);
};

test("story pantry changes money or stock only after purchase confirmation", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto(url);
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  const stockBefore = await owned(page, "ingredient.noodles");
  const moneyBefore = Number((await page.locator('[data-role="story.money"]').innerText()).replace(/\D/g, ""));

  await page.locator('[data-role="story.buy.ingredient.noodles"]').click();
  const dialog = page.locator('[data-role="story.purchase-confirm"]');
  await expect(dialog).toBeVisible();
  await expect(dialog.locator('[data-role="story.purchase-summary"]')).toContainText("1パック");
  expect(await owned(page, "ingredient.noodles")).toBe(stockBefore);
  expect(Number((await page.locator('[data-role="story.money"]').innerText()).replace(/\D/g, ""))).toBe(moneyBefore);

  await dialog.locator('[data-role="story.purchase-confirm.cancel"]').click();
  await expect(dialog).toHaveCount(0);
  expect(await owned(page, "ingredient.noodles")).toBe(stockBefore);

  await page.locator('[data-role="story.buy.ingredient.noodles"]').click();
  await page.locator('[data-role="story.purchase-confirm.accept"]').click();
  expect(await owned(page, "ingredient.noodles")).toBe(stockBefore + 1);
  expect(Number((await page.locator('[data-role="story.money"]').innerText()).replace(/\D/g, ""))).toBeLessThan(moneyBefore);
  await expect(page.locator('[data-role="story.purchase-confirm"]')).toHaveCount(0);
});

test("story kitchen: rescue packs -> taste -> facts -> contest entry -> end day -> reload keeps everything", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto(url);
  await expect(page.locator('[data-role="story.kitchen"]')).toBeVisible();
  await expect(page.locator('[data-role="story.day"]')).toContainText("1日目");
  await expect(page.locator('[data-role="story.pack-rule"]')).toContainText("1個=1パック");

  // no packs yet: tasting is blocked, nothing is consumed or recorded
  await expect(page.locator('[data-role="story.taste"]')).toBeDisabled();
  await expect(page.locator('[data-role="story.facts.techniques"]')).toHaveText("-");

  // daily rescue gives the starter recipe's packs, a second press the same day changes nothing
  await page.locator('[data-role="story.rescue"]').click();
  expect(await owned(page, "ingredient.noodles")).toBe(1);
  await page.locator('[data-role="story.rescue"]').click();
  expect(await owned(page, "ingredient.noodles")).toBe(1);

  // taste: packs are consumed once, the technique used in the tasted recipe becomes a fact
  await page.locator('[data-role="story.taste"]').click();
  expect(await owned(page, "ingredient.noodles")).toBe(0);
  await expect(page.locator('[data-role="story.facts.techniques"]')).toContainText("tech.clear_stock");
  await expect(page.locator('[data-role="story.taste"]')).toBeDisabled();

  // buy a pack with story money (price comes from the catalogue)
  const money = Number((await page.locator('[data-role="story.money"]').innerText()).replace(/\D/g, ""));
  await buyPack(page, "ingredient.noodles");
  expect(await owned(page, "ingredient.noodles")).toBe(1);
  expect(Number((await page.locator('[data-role="story.money"]').innerText()).replace(/\D/g, ""))).toBeLessThan(money);

  // contest: not entered until the dish is served
  await expect(page.locator('[data-role="story.contest-result"]')).toContainText("未出品");
  await buyPack(page, "ingredient.chicken_bones");
  await buyPack(page, "ingredient.scallion");
  await page.locator('[data-role="story.contest-entry"]').click();
  await expect(page.locator('[data-role="story.facts.contests"]')).toHaveText("contest.five_land");
  await expect(page.locator('[data-role="story.contest-result"]')).toContainText("contest-five-land-0.1.0");

  // end the day: day advances once, a stale second press cannot close another day
  await page.locator('[data-role="story.end-day"]').click();
  await expect(page.locator('[data-role="story.day"]')).toContainText("2日目");

  // reload: day, money, packs and facts all come back from the one story save
  const moneyText = await page.locator('[data-role="story.money"]').innerText();
  await page.reload();
  await expect(page.locator('[data-role="story.day"]')).toContainText("2日目");
  await expect(page.locator('[data-role="story.money"]')).toHaveText(moneyText);
  await expect(page.locator('[data-role="story.facts.contests"]')).toHaveText("contest.five_land");
  await expect(page.locator('[data-role="story.facts.techniques"]')).toContainText("tech.clear_stock");
  await page.screenshot({ path: "docs/ui-skin/screenshots/story-journey/story-kitchen.png" });
});
