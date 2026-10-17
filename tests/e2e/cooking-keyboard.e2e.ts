import { expect, test, type Page } from "@playwright/test";

/** Issue #85: the main free-cooking journey can be completed with the keyboard alone. */
async function tabUntil(page: Page, predicate: () => Promise<boolean>, limit = 120): Promise<void> {
  for (let i = 0; i < limit; i += 1) {
    if (await predicate()) return;
    await page.keyboard.press("Tab");
  }
  throw new Error("tab_target_not_reached");
}
const focusedMatches = (page: Page, selector: string) => async () => page.evaluate((sel) => document.activeElement?.matches(sel) ?? false, selector);

test("add a topping, select its slot, taste, skip the show and go back using only the keyboard", async ({ page }) => {
  test.setTimeout(180_000);
  await page.setViewportSize({ width: 1600, height: 900 });
  await page.goto("/");
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await tabUntil(page, async () => page.evaluate(() => document.activeElement?.tagName === "BUTTON" && (document.activeElement.textContent ?? "").includes("ラーメン制作モード")));
  await page.keyboard.press("Enter");
  await expect(page.locator(".dish-canvas").first()).toHaveAttribute("data-dish-assets-loaded", "true");

  // Palette: an ingredient card is reachable and Enter adds it.
  const occupied = await page.locator(".slot-tile.occupied").count();
  await tabUntil(page, async () => page.evaluate(() => document.activeElement?.matches(".ingredient-card") === true && document.activeElement.getAttribute("aria-label") === "青ねぎ"), 160);
  await page.keyboard.press("Enter");
  await expect(page.locator(".slot-tile.occupied")).toHaveCount(occupied + 1);

  // The new slot tile is reachable and selectable by keyboard.
  await tabUntil(page, focusedMatches(page, ".slot-tile"));
  await page.keyboard.press("Enter");
  await expect(page.locator(".slot-tile.selected")).toHaveCount(1);

  // Taste: reachable, Enter starts the reveal.
  await tabUntil(page, focusedMatches(page, ".kitchen-taste"));
  await page.keyboard.press("Enter");
  await expect(page.locator('[data-role="tasting.scene"]')).toBeVisible();
  // Esc skips the show, then the back button is focused/reachable and Enter returns to editing.
  await page.keyboard.press("Escape");
  await expect(page.locator('[data-role="tasting.back"]')).toBeVisible({ timeout: 15_000 });
  await tabUntil(page, focusedMatches(page, '[data-role="tasting.back"]'), 12);
  await page.keyboard.press("Enter");
  await expect(page.locator('[data-role="tasting.scene"]')).toHaveCount(0);
  // No visible enabled button is dropped from the tab order. Tabs (role="tab") use the roving-tabindex pattern on purpose: one stop,
  // arrow keys between them (covered by cooking-step-tabs.e2e.ts).
  const unfocusable = await page.evaluate(() => Array.from(document.querySelectorAll<HTMLElement>("main.kitchen-screen button:not([disabled])")).filter((el) => el.tabIndex < 0 && el.getAttribute("role") !== "tab" && !el.closest("[aria-hidden='true']") && el.offsetParent !== null).map((el) => el.className || el.textContent));
  expect(unfocusable, "visible enabled buttons removed from the tab order").toEqual([]);
});
