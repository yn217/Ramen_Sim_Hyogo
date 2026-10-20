import { expect, test } from "@playwright/test";

test("renders the TOP039 BWL004 chashu draft in Pixi without adding it to the player palette", async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.goto("/?reviewTopping=TOP039");
  await page.getByRole("button", { name: "ラーメン制作モード（自由制作）" }).click();
  const saveKey = "ramen-sim-hyogo:prototype-cooking:browser-prototype";
  await expect.poll(() => page.evaluate((key) => localStorage.getItem(key), saveKey)).not.toBeNull();
  await page.reload();
  await expect.poll(() => page.evaluate((key) => localStorage.getItem(key), saveKey)).not.toBeNull();
  await page.evaluate((key) => {
    const save = JSON.parse(localStorage.getItem(key) ?? "null") as {
      state?: { recipe?: { slots?: Array<null | { visualAssetId: string | null; placement: { x: number; y: number; scale: number } }> } };
    } | null;
    const firstSlot = save?.state?.recipe?.slots?.find((slot) => slot !== null);
    if (!save || !firstSlot) throw new Error("free_cooking_seed_recipe_missing_after_reload");
    firstSlot.visualAssetId = "TOP039";
    firstSlot.placement = { ...firstSlot.placement, x: 0.46, y: 0.68, scale: 1.1 };
    localStorage.setItem(key, JSON.stringify(save));
  }, saveKey);
  await page.getByRole("button", { name: /つづきから|ラーメン制作モード（自由制作）/ }).click();
  const dish = page.locator(".dish-canvas");
  await expect(dish).toHaveAttribute("data-bowl-loaded", "true");
  await expect(dish).toHaveAttribute("data-toppings-loaded", "true");
  await expect(dish).toHaveAttribute("data-vessel-occlusion-source", "registered-mask-asset");
  await expect(page.locator(".ingredient-card")).toHaveCount(6);
  const skip = page.getByRole("button", { name: "スキップ" });
  if (await skip.isVisible()) await skip.click();
  for (const size of [{ width: 1920, height: 1080 }, { width: 1600, height: 900 }, { width: 1280, height: 720 }]) {
    await page.setViewportSize(size);
    await expect(dish).toHaveAttribute("data-toppings-loaded", "true");
    await page.screenshot({ path: `test-results/top039-bwl004-chashu-${size.width}x${size.height}.png`, fullPage: true });
  }
});
