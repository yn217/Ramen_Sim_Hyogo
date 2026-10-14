import { expect, test } from "@playwright/test";

for (const reducedMotion of ["no-preference", "reduce"] as const) {
  test(`CFX007 commits roast immediately and ${reducedMotion === "reduce" ? "skips" : "plays"} its display transition`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion });
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.goto("/");
    await page.getByRole("button", { name: "ラーメン制作モード（自由制作）" }).click();

    const canvas = page.locator(".dish-canvas");
    await expect(canvas).toHaveAttribute("data-toppings-loaded", "true");
    await page.locator(".ingredient-panel").getByRole("button", { name: /潮凪の玉ねぎ/ }).click();
    const roast = page.getByRole("button", { name: "ロースト（1回押す）" });
    await expect(roast).toBeEnabled();
    await roast.click();

    // The prepared state is committed immediately; the old sprite only fades visually.
    await expect(roast).toBeDisabled();
    if (reducedMotion === "reduce") {
      await expect(canvas).toHaveAttribute("data-cooking-transition-active", "false");
    } else {
      await expect(canvas).toHaveAttribute("data-cooking-transition-active", "true");
      await expect(canvas).toHaveAttribute("data-cooking-transition-active", "false", { timeout: 5_000 });
    }
  });
}
