import { expect, test } from "@playwright/test";

test("free cooking applies the draft auto-arrangement through undo, redo, and reload", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await page.getByRole("button", { name: "ラーメン制作モード（自由制作）" }).click();

  const canvas = page.locator(".dish-canvas canvas");
  await expect(canvas).toBeVisible();
  // The tool row sits over the empty lower part of the canvas square; compare only the dish pixels, not button hover states.
  const dishPixels = async () => {
    await expect(page.locator(".dish-canvas")).toHaveAttribute("data-plating-motion-active", "false");
    return canvas.screenshot({ style: ".ks-bowlbar, .ks-dragnote { visibility: hidden !important; }" });
  };
  await expect(page.getByRole("note").filter({ hasText: "素材の形を使って重なりを抑える試作配置" })).toBeVisible();
  const initial = await dishPixels();

  const autoArrange = page.getByRole("button", { name: "おまかせ" });
  await expect(autoArrange).toBeEnabled();
  await autoArrange.click();
  const arranged = await dishPixels();
  expect(arranged.equals(initial)).toBe(false);
  await expect(page.locator(".notice-area")).toContainText("試作テンプレートで配置しました");
  await expect(page.getByRole("button", { name: "ひとつ戻す" })).toBeEnabled();

  await page.getByRole("button", { name: "ひとつ戻す" }).click();
  const undone = await dishPixels();
  expect(undone.equals(initial)).toBe(true);
  await page.getByRole("button", { name: "やり直す" }).click();
  const redone = await dishPixels();
  expect(redone.equals(arranged)).toBe(true);

  await page.getByRole("button", { name: "保存", exact: true }).click();
  await page.reload();
  await page.locator(".mode-card-button.primary").click();
  const restored = await dishPixels();
  expect(restored.equals(arranged)).toBe(true);
});
