import { expect, test } from "@playwright/test";
import { projectBowlPoint } from "../../src/ui/cooking/plating-canvas-geometry.js";

test("a drag with its anchor inside but visible topping beyond the bowl rim is cancelled", async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 900 });
  await page.goto("/");
  await page.getByRole("button", { name: /ラーメン制作モード（自由制作）/ }).click();

  const undo = page.getByRole("button", { name: "元に戻す" });
  await expect(undo).toBeDisabled();
  const canvas = page.locator(".dish-canvas canvas");
  const bounds = await canvas.boundingBox();
  if (!bounds) throw new Error("dish_canvas_bounds_missing");

  const [startX, startY] = projectBowlPoint({ x: 0.52, y: 0.33 }, bounds.width, bounds.height);
  // The anchor is inside the editable liquid ellipse, but the full-width scallion sprite spills past its rim.
  // Keep the anchor inside the vessel mask while moving the full-width sprite beyond it.
  const [targetX, targetY] = projectBowlPoint({ x: 0.98, y: 0.5 }, bounds.width, bounds.height);
  await page.mouse.move(bounds.x + startX, bounds.y + startY);
  await page.mouse.down();
  await page.mouse.move(bounds.x + targetX, bounds.y + targetY, { steps: 8 });
  await page.mouse.up();

  await expect(undo).toBeDisabled();
});

test("CFX001 lifts a dragged topping immediately and restores it after an invalid release", async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 900 });
  await page.goto("/");
  await page.getByRole("button", { name: /ラーメン制作モード（自由制作）/ }).click();

  const canvas = page.locator(".dish-canvas canvas");
  const usedSlot = page.locator(".slot-tile.occupied").first();
  await expect(usedSlot).toBeVisible();
  await usedSlot.click();
  await expect(usedSlot).toHaveAttribute("aria-pressed", "true");
  await page.evaluate(() => new Promise<void>((resolve) => requestAnimationFrame(() => resolve())));
  const bounds = await canvas.boundingBox();
  if (!bounds) throw new Error("dish_canvas_bounds_missing");

  const [startX, startY] = projectBowlPoint({ x: 0.52, y: 0.33 }, bounds.width, bounds.height);
  const pointerPoint = { x: bounds.x + startX, y: bounds.y + startY };
  await page.mouse.move(pointerPoint.x, pointerPoint.y);
  const dish = page.locator(".dish-canvas");
  const captureDish = () => page.screenshot({ clip: bounds, animations: "disabled" });
  const before = await captureDish();
  await page.mouse.down();
  await expect(dish).toHaveAttribute("data-drag-active", "true");
  await page.waitForTimeout(50);
  // A page-level clip avoids locator.screenshot() scrolling the Pixi canvas while the pointer is held.
  const lifted = await captureDish();
  expect(Buffer.compare(before, lifted)).not.toBe(0);

  const [outsideX, outsideY] = projectBowlPoint({ x: 0.98, y: 0.49 }, bounds.width, bounds.height);
  await page.mouse.move(bounds.x + outsideX, bounds.y + outsideY, { steps: 4 });
  await page.mouse.up();
  await expect(dish).toHaveAttribute("data-drag-active", "false");
  await expect(page.locator(".notice-area")).toContainText("器の盛り付け範囲から外れました");
  await expect.poll(async () => Buffer.compare(before, await captureDish()), { timeout: 2_000 }).toBe(0);
});

test("CFX002 settles a committed topping drop without changing the undoable recipe result", async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 900 });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/");
  await page.getByRole("button", { name: /ラーメン制作モード（自由制作）/ }).click();

  const canvas = page.locator(".dish-canvas canvas");
  const dish = page.locator(".dish-canvas");
  const undo = page.getByRole("button", { name: "元に戻す" });
  const redo = page.getByRole("button", { name: "やり直す" });
  const usedSlot = page.locator(".slot-tile.occupied").first();
  await expect(usedSlot).toBeVisible();
  await expect(undo).toBeDisabled();
  await usedSlot.click();
  await page.evaluate(() => new Promise<void>((resolve) => requestAnimationFrame(() => resolve())));
  const bounds = await canvas.boundingBox();
  if (!bounds) throw new Error("dish_canvas_bounds_missing");
  const [startX, startY] = projectBowlPoint({ x: 0.52, y: 0.33 }, bounds.width, bounds.height);
  const [dropX, dropY] = projectBowlPoint({ x: 0.48, y: 0.42 }, bounds.width, bounds.height);
  await page.mouse.move(bounds.x + startX, bounds.y + startY);
  await page.mouse.down();
  await expect(dish).toHaveAttribute("data-drag-active", "true");
  await page.mouse.move(bounds.x + dropX, bounds.y + dropY, { steps: 3 });
  await page.mouse.up();

  await expect(undo).toBeEnabled();
  await expect(dish).toHaveAttribute("data-settle-active", "true");
  await expect(dish).toHaveAttribute("data-settle-active", "false", { timeout: 2_000 });
  await expect(undo).toBeEnabled();
  await undo.click();
  await expect(undo).toBeDisabled();
  await expect(redo).toBeEnabled();
  await redo.click();
  await expect(undo).toBeEnabled();
  await expect(redo).toBeDisabled();
});

test("keyboard nudges stop before the visible topping footprint crosses the bowl rim", async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 900 });
  await page.goto("/");
  await page.getByRole("button", { name: /ラーメン制作モード（自由制作）/ }).click();
  await page.locator(".slot-tile.occupied").first().click();

  const undo = page.getByRole("button", { name: "元に戻す" });
  const moveRight = page.getByRole("button", { name: "具材を右へ移動" });
  let attempts = 0;
  while (attempts < 30) {
    await moveRight.click();
    attempts += 1;
    if ((await page.locator(".notice-area").innerText()).includes("器の盛り付け範囲から外れました")) break;
  }

  expect(attempts).toBeGreaterThan(0);
  expect(attempts).toBeLessThan(20); // The center-only guard allowed the scallion to reach the far rim.
  await expect(undo).toBeEnabled();
  await expect(page.locator(".notice-area")).toContainText("器の盛り付け範囲から外れました");
});

test("palette drop rejects a new topping when its visible artwork would cross the bowl rim", async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 900 });
  await page.goto("/");
  await page.getByRole("button", { name: /ラーメン制作モード（自由制作）/ }).click();

  const undo = page.getByRole("button", { name: "元に戻す" });
  await expect(undo).toBeDisabled();
  const canvas = page.locator(".dish-canvas canvas");
  const bounds = await canvas.boundingBox();
  if (!bounds) throw new Error("dish_canvas_bounds_missing");
  const [dropX, dropY] = projectBowlPoint({ x: 0.93, y: 0.5 }, bounds.width, bounds.height);
  const scallion = page.locator(".ingredient-panel").getByRole("button", { name: /青ねぎ/ });
  await scallion.dragTo(canvas, { targetPosition: { x: dropX, y: dropY } });

  await expect(page.locator(".slot-tile.occupied")).toHaveCount(1);
  await expect(undo).toBeDisabled();
});
