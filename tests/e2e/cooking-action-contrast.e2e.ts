import { expect, test, type Locator } from "@playwright/test";

/** Issue #85: action buttons stay readable (WCAG AA 4.5:1) when disabled, and a disabled button says why. */
async function contrast(button: Locator): Promise<number> {
  return button.evaluate((element) => {
    const channels = (value: string) => (value.match(/[\d.]+/g) ?? []).slice(0, 4).map(Number);
    const luminance = ([r, g, b]: number[]) => {
      const [lr, lg, lb] = [r!, g!, b!].map((v) => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; });
      return 0.2126 * lr! + 0.7152 * lg! + 0.0722 * lb!;
    };
    const style = getComputedStyle(element);
    const fg = channels(style.color), bg = channels(style.backgroundColor);
    if ((bg[3] ?? 1) < 1 || Number(style.opacity) < 1) return 0; // translucency makes the ratio depend on the backdrop: treat as failing
    const [hi, lo] = [luminance(fg), luminance(bg)].sort((a, b) => b - a);
    return (hi! + 0.05) / (lo! + 0.05);
  });
}

{
  test(`ja: taste / save / sale stay readable enabled and disabled, disabled ones explain themselves`, async ({ page }) => {
    test.setTimeout(120_000);
    await page.setViewportSize({ width: 1600, height: 900 });
    await page.goto("/");
    await page.evaluate(() => localStorage.clear());
    await page.reload();
    await page.getByRole("button", { name: /ラーメン制作モード（自由制作）/ }).click();
    await expect(page.locator(".dish-canvas").first()).toHaveAttribute("data-dish-assets-loaded", "true");
    const tasteButton = page.locator(".kitchen-taste");
    const saleButton = page.locator(".mock-action-sale");
    const saveButton = page.locator(".kitchen-save");
    expect(await contrast(tasteButton)).toBeGreaterThanOrEqual(4.5);
    expect(await contrast(saveButton)).toBeGreaterThanOrEqual(4.5);
    // Sale is always disabled for now.
    await expect(saleButton).toBeDisabled();
    expect(await contrast(saleButton)).toBeGreaterThanOrEqual(4.5);
    await expect(saleButton).toHaveAttribute("title", /.+/);
    // After tasting, the same recipe cannot be tasted again: disabled, readable, with a reason.
    await tasteButton.click();
    await page.locator('[data-role="tasting.back"]').click({ timeout: 30_000 });
    await expect(tasteButton).toBeDisabled();
    expect(await contrast(tasteButton)).toBeGreaterThanOrEqual(4.5);
    await expect(tasteButton).toHaveAttribute("title", /.+/);
  });
}
