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
  const [targetX, targetY] = projectBowlPoint({ x: 0.7, y: 0.5 }, bounds.width, bounds.height);
  await page.mouse.move(bounds.x + startX, bounds.y + startY);
  await page.mouse.down();
  await page.mouse.move(bounds.x + targetX, bounds.y + targetY, { steps: 8 });
  await page.mouse.up();

  await expect(undo).toBeDisabled();
});
