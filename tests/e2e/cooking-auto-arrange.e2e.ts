import { expect, test } from "@playwright/test";

test("free cooking applies the draft auto-arrangement through undo, redo, and reload", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await page.getByRole("button", { name: "ラーメン制作モード（自由制作）" }).click();

  const canvas = page.locator(".dish-canvas canvas");
  await expect(canvas).toBeVisible();
  await expect(page.getByRole("note").filter({ hasText: "素材の形を使って重なりを抑える試作配置" })).toBeVisible();
  const initial = await canvas.screenshot();

  const autoArrange = page.getByRole("button", { name: "自動盛り付け" });
  await expect(autoArrange).toBeEnabled();
  await autoArrange.click();
  const arranged = await canvas.screenshot();
  expect(arranged.equals(initial)).toBe(false);
  await expect(page.locator(".notice-area")).toContainText("試作テンプレートで配置しました");
  await expect(page.getByRole("button", { name: "元に戻す" })).toBeEnabled();

  await page.getByRole("button", { name: "元に戻す" }).click();
  const undone = await canvas.screenshot();
  expect(undone.equals(initial)).toBe(true);
  await page.getByRole("button", { name: "やり直す" }).click();
  const redone = await canvas.screenshot();
  expect(redone.equals(arranged)).toBe(true);

  await page.getByRole("button", { name: "保存", exact: true }).click();
  await page.reload();
  await page.locator(".mode-card-button.primary").click();
  const restored = await page.locator(".dish-canvas canvas").screenshot();
  expect(restored.equals(arranged)).toBe(true);
});
