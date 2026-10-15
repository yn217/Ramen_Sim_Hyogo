import { expect, test } from "@playwright/test";

for (const [width, height] of [[1920, 1080], [1600, 900], [1280, 720]] as const) {
  test(`clips a square legacy broth texture to the oblique bowl opening at ${width}x${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto("/");
    await page.getByRole("button", { name: /ラーメン制作モード（自由制作）/ }).click();

    const saveKey = "ramen-sim-hyogo:prototype-cooking:browser-prototype";
    await expect.poll(() => page.evaluate((key) => localStorage.getItem(key), saveKey)).not.toBeNull();
    await page.evaluate((key) => {
      const raw = localStorage.getItem(key);
      if (!raw) throw new Error("prototype_save_missing");
      const record = JSON.parse(raw);
      record.state.recipe.broth.visualAssetId = "BRO002";
      localStorage.setItem(key, JSON.stringify(record));
    }, saveKey);

    await page.reload();
    await page.locator(".mode-card-button.primary").click();
    const dish = page.locator(".dish-canvas");
    await expect(dish).toHaveAttribute("data-ready", "true");
    await expect(dish).toHaveAttribute("data-toppings-loaded", "true");
    await expect(dish).not.toHaveAttribute("data-asset-fallback-count", /.+/);
    await dish.locator("canvas").screenshot({ path: `test-results/bro002-oblique-bowl-clip-${width}x${height}.png` });
  });
}
