import { expect, test } from "@playwright/test";

test("renders the TOP038 oblique sea-bream draft in Pixi without adding it to the player palette", async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.goto("/");
  await page.getByRole("button", { name: "ラーメン制作モード（自由制作）" }).click();
  const saveKey = "ramen-sim-hyogo:prototype-cooking:browser-prototype";
  await expect.poll(() => page.evaluate((key) => localStorage.getItem(key), saveKey)).not.toBeNull();
  await page.evaluate((key) => {
    const save = JSON.parse(localStorage.getItem(key) ?? "null") as {
      state?: { recipe?: { slots?: Array<null | { visualAssetId: string | null; placement: { x: number; y: number; scale: number } }> } };
    } | null;
    const firstSlot = save?.state?.recipe?.slots?.find((slot) => slot !== null);
    if (!save || !firstSlot) throw new Error("free_cooking_seed_recipe_missing");
    firstSlot.visualAssetId = "TOP038";
    firstSlot.placement = { ...firstSlot.placement, x: 0.5, y: 0.69, scale: 1.25 };
    localStorage.setItem(key, JSON.stringify(save));
  }, saveKey);

  const toppingRequest = page.waitForResponse((response) => response.url().includes("top014-oblique-v6.png") && response.ok());
  await page.reload();
  await page.locator(".mode-card-button.primary").click();
  await toppingRequest;
  const dish = page.locator(".dish-canvas");
  await expect(dish).toHaveAttribute("data-bowl-loaded", "true");
  await expect(dish).toHaveAttribute("data-toppings-loaded", "true");
  await expect(dish).toHaveAttribute("data-vessel-occlusion-source", "registered-mask-asset");
  await expect(page.locator(".ingredient-card")).toHaveCount(6);

  for (const size of [{ width: 1920, height: 1080 }, { width: 1600, height: 900 }, { width: 1280, height: 720 }]) {
    await page.setViewportSize(size);
    await expect(dish).toHaveAttribute("data-toppings-loaded", "true");
    await page.screenshot({ path: `test-results/top038-in-pixi-${size.width}x${size.height}.png`, fullPage: true });
  }
});
