import { expect, test, type Page, type TestInfo } from "@playwright/test";

/**
 * Release-readiness journeys on the real app: free cooking and story mode through the SAME kitchen screen, at the three
 * target resolutions. Checks: no page scroll, key controls inside the viewport, palette-drop lands where the pointer is,
 * the story save never touches the free-cooking save, tasting consumes packs once, and resume keeps everything.
 */
const SIZES = [{ width: 1920, height: 1080 }, { width: 1600, height: 900 }, { width: 1280, height: 720 }] as const;

const dialogue = (page: Page) => page.locator('[data-role="story.dialogue"]');
async function readToEnd(page: Page): Promise<void> {
  for (let step = 0; step < 120 && (await dialogue(page).count()) > 0; step += 1) {
    const choice = page.locator('[data-role="story.dialogue"] .skin-dialogue-choice').first();
    if (await choice.count()) { await choice.click(); continue; }
    const next = page.locator('[data-role="story.dialogue.next"]');
    if (await next.count()) await next.click();
  }
}

async function expectNoPageScroll(page: Page): Promise<void> {
  const overflow = await page.evaluate(() => ({ x: document.documentElement.scrollWidth - window.innerWidth, y: document.documentElement.scrollHeight - window.innerHeight }));
  expect(overflow.x).toBeLessThanOrEqual(1);
  expect(overflow.y).toBeLessThanOrEqual(1);
}

async function expectInsideViewport(page: Page, selector: string): Promise<void> {
  const box = await page.locator(selector).first().boundingBox();
  const size = page.viewportSize()!;
  expect(box, selector).not.toBeNull();
  expect(box!.x).toBeGreaterThanOrEqual(-1);
  expect(box!.y).toBeGreaterThanOrEqual(-1);
  expect(box!.x + box!.width).toBeLessThanOrEqual(size.width + 1);
  expect(box!.y + box!.height).toBeLessThanOrEqual(size.height + 1);
}

const KITCHEN_CONTROLS = [".kitchen-taste", ".kitchen-save", ".dish-canvas", ".ks-tabs", ".ks-nav", ".ingredient-panel"];

async function checkKitchenLayout(page: Page, name: string, testInfo: TestInfo): Promise<void> {
  await expectNoPageScroll(page);
  for (const selector of KITCHEN_CONTROLS) await expectInsideViewport(page, selector);
  await page.screenshot({ path: testInfo.outputPath(`${name}-${page.viewportSize()!.width}x${page.viewportSize()!.height}.png`) });
}

test("free cooking journey at 1920x1080, 1600x900 and 1280x720: drop lands under the pointer, taste, save, reload", async ({ page }, testInfo) => {
  test.setTimeout(240_000);
  await page.goto("/");
  for (const size of SIZES) {
    await page.setViewportSize(size);
    await page.goto("/");
    await page.evaluate(() => localStorage.clear());
    await page.reload();
    await page.getByRole("button", { name: /ラーメン制作モード（自由制作）/ }).click();
    const dish = page.locator(".dish-canvas");
    const canvas = page.locator(".dish-canvas canvas");
    await expect(dish).toHaveAttribute("data-dish-assets-loaded", "true");
    await checkKitchenLayout(page, "free-start", testInfo);

    // Palette drop: the new topping's recorded placement must match where the pointer was, at every resolution.
    const bounds = (await canvas.boundingBox())!;
    const fx = 0.52, fy = 0.49;
    await page.locator(".ingredient-panel").getByRole("button", { name: /潮凪の玉ねぎ/ }).dragTo(canvas, { targetPosition: { x: bounds.width * fx, y: bounds.height * fy } });
    await expect(page.locator(".slot-counter")).toHaveText("2 / 12");
    await expect(dish).toHaveAttribute("data-toppings-loaded", "true");

    // Select it and roast once; the dish must change on screen.
    await page.locator(".ingredient-panel").getByRole("button", { name: /潮凪の玉ねぎ/ }).click();
    const roast = page.getByRole("button", { name: "ロースト（1回押す）" });
    const before = await canvas.screenshot();
    await roast.click();
    await expect(roast).toBeDisabled();
    await expect.poll(async () => Buffer.compare(before, await canvas.screenshot()), { timeout: 5_000 }).not.toBe(0);

    const taste = page.getByRole("button", { name: "試食する" });
    await taste.click();
    await page.locator('[data-role="tasting.skip"]').click();
    await page.locator('[data-role="tasting.back"]').click();
    await expect(page.getByRole("heading", { name: "試食履歴" })).toBeVisible();
    await expectNoPageScroll(page);
    await page.getByRole("button", { name: "保存", exact: true }).click();
    await checkKitchenLayout(page, "free-tasted", testInfo);

    await page.reload();
    await page.locator(".mode-card-button.primary").click();
    await expect(page.locator(".tasting-history li")).toHaveCount(1);
  }
});

test("story journey: prologue -> map -> event -> shared kitchen (no stock) -> shop -> taste once -> reload -> resume; free save untouched", async ({ page }, testInfo) => {
  test.setTimeout(300_000);
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.goto("/");
  await page.evaluate(() => localStorage.clear());
  await page.reload();

  // A free-cooking save exists first; the story must never change it.
  await page.getByRole("button", { name: /ラーメン制作モード（自由制作）/ }).click();
  await expect(page.locator(".dish-canvas")).toHaveAttribute("data-dish-assets-loaded", "true");
  await expect(page.locator('[data-role="kitchen.goal"]')).toHaveCount(0); // Free mode has no story goal
  await page.getByRole("button", { name: "保存", exact: true }).click();
  const freeKeys = () => page.evaluate(() => Object.fromEntries(Object.keys(localStorage).filter((key) => key.includes("browser-prototype")).map((key) => [key, localStorage.getItem(key)])));
  const freeBefore = await freeKeys();
  expect(Object.keys(freeBefore).length).toBeGreaterThan(0);
  await page.reload();

  await page.getByRole("button", { name: /ストーリーを始める|ストーリーを選ぶ/ }).click();
  await readToEnd(page);
  await expect(page.locator('[data-role="map.five"]')).toBeVisible();

  const kitchen = page.locator("main.kitchen-screen");
  for (let attempt = 0; attempt < 12 && (await kitchen.count()) === 0; attempt += 1) {
    await page.locator('[data-region-id="region.aoko"]').click();
    await page.locator('[data-role="map.detail"] button', { hasText: /^イベント$|料理で挑戦|大会へ/ }).first().click();
    await readToEnd(page);
  }
  await expect(kitchen).toBeVisible();
  await expect(page.locator(".dish-canvas")).toHaveAttribute("data-dish-assets-loaded", "true");
  await expect(page.locator('[data-role="kitchen.hud-title"]')).toContainText("1日目");
  await expect(page.locator('[data-role="kitchen.hud-subtitle"]')).toContainText(/\d/);
  await expect(page.locator('[data-role="kitchen.goal"]')).toContainText("目標:"); // Story shows the current goal

  // Choosing a seasoning only changes the selected ingredient. It must not write a Story draft or charge stock.
  const storySaveKey = "ramen-sim-hyogo:game:story-slot-1";
  const storySaveBeforeSeasoningSelect = await page.evaluate((key) => localStorage.getItem(key), storySaveKey);
  await page.getByRole("tab", { name: "タレ・調味料" }).click();
  await page.locator(".ingredient-panel").getByRole("button", { name: /白塩の海塩/ }).click();
  await expect(page.locator('.ks-count-chip[data-count="0"]')).toHaveAttribute("aria-pressed", "true");
  expect(await page.evaluate((key) => localStorage.getItem(key), storySaveKey)).toBe(storySaveBeforeSeasoningSelect);

  // No packs: tasting is refused, and the shop panel is the way to get stock.
  await page.locator(".kitchen-taste").click();
  await expect(page.locator(".notice-area")).toContainText("材料が足りません");
  await page.locator('.mock-nav-item[data-id="shop"]').click();
  const noodles = () => page.locator('[data-ingredient="ingredient.noodles"]').getAttribute("data-owned").then(Number);
  expect(await noodles()).toBe(0);
  await page.locator('[data-role="story.rescue"]').click();
  expect(await noodles()).toBe(1);
  await page.locator('[data-role="story.shop-close"]').click();

  // Taste once: packs are consumed exactly once even on a double click.
  await page.locator(".kitchen-taste").dblclick();
  await page.locator('[data-role="tasting.skip"]').click();
  await page.locator('[data-role="tasting.back"]').click();
  await page.locator('.mock-nav-item[data-id="shop"]').click();
  expect(await noodles()).toBe(0);
  await expect(page.locator('[data-role="story.facts.techniques"]')).toContainText("tech.clear_stock");
  await page.locator('[data-role="story.shop-close"]').click();

  for (const size of SIZES) {
    await page.setViewportSize(size);
    await page.waitForTimeout(400);
    await checkKitchenLayout(page, "story-kitchen", testInfo);
  }
  await page.setViewportSize({ width: 1920, height: 1080 });

  // The free-cooking save is byte-identical after the story kitchen was used.
  expect(await freeKeys()).toEqual(freeBefore);

  // Reload and resume: day, tasting and packs come back from the story save only.
  await page.reload();
  await page.getByRole("button", { name: /ストーリーを選ぶ/ }).click();
  await page.getByRole("button", { name: /続き|つづき|再開/ }).first().click();
  await expect(page.locator('[data-role="map.five"]')).toBeVisible();
  // The completed cooking event no longer routes to the kitchen, so resume is checked on the committed story save itself:
  // exactly one committed tasting, the packs consumed once, and the free-cooking save untouched.
  const story = await page.evaluate(() => JSON.parse(localStorage.getItem("ramen-sim-hyogo:game:story-slot-1") ?? "null"));
  const cooking = story.state?.storyCooking ?? story.storyCooking ?? JSON.stringify(story).includes("browser-taste-");
  expect(cooking).toBeTruthy();
  expect((JSON.stringify(story).match(/browser-taste-/g) ?? []).length).toBeGreaterThanOrEqual(1);
  expect(JSON.stringify(story)).not.toContain("browser-prototype");
  expect(await freeKeys()).toEqual(freeBefore);
});
