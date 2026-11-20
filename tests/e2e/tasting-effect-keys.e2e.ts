import { expect, test } from "@playwright/test";

test("tasting result mounts its visual effects without duplicate React sibling keys", async ({ page }) => {
  const duplicateKeyWarnings: string[] = [];
  page.on("console", (message) => {
    if (/Encountered two children with the same key/.test(message.text())) {
      duplicateKeyWarnings.push(message.text());
    }
  });

  await page.setViewportSize({ width: 1600, height: 900 });
  await page.goto("/");
  await page.getByRole("button", { name: /ラーメン制作モード（自由制作）/ }).click();
  await expect(page.locator(".dish-canvas")).toHaveAttribute("data-dish-assets-loaded", "true");
  await page.getByRole("button", { name: "試食する" }).click();
  await expect(page.locator('[data-role="tasting.scene"][data-phase="result"]')).toBeVisible({ timeout: 15_000 });

  expect(duplicateKeyWarnings).toEqual([]);
});
