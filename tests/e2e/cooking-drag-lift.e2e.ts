import { expect, test } from "@playwright/test";

test("Pixi drag lifts only the topping art and commits its placement on release", async ({ page }) => {
  await page.setViewportSize({ width: 1680, height: 940 });
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: /ラーメン制作モード（自由制作）/ }).click();

  const dish = page.locator(".dish-canvas");
  const canvas = page.locator(".dish-canvas canvas");
  await expect(dish).toHaveAttribute("data-dish-assets-loaded", "true");
  await expect(canvas).toHaveAttribute("data-drag-lift-active", "false");
  const bounds = await canvas.boundingBox();
  if (!bounds) throw new Error("dish_canvas_bounds_missing");
  const slotCount = page.locator(".dish-heading .slot-counter");
  await expect(slotCount).toHaveText("1 / 12");
  const onionCard = page.locator(".ingredient-panel").getByRole("button", { name: /潮凪の玉ねぎ/ });
  await onionCard.dragTo(canvas, { targetPosition: { x: bounds.width * 0.52, y: bounds.height * 0.49 } });
  await expect(slotCount).toHaveText("2 / 12");
  await expect(dish).toHaveAttribute("data-toppings-loaded", "true");

  // Palette drops are transformed from this exact canvas-local pointer position.
  const start = { x: bounds.x + bounds.width * 0.5, y: bounds.y + bounds.height * 0.5 };

  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  await expect(canvas).toHaveAttribute("data-drag-lift-active", "true");
  await expect(slotCount).toHaveText("2 / 12"); // pointer movement is visual-only until release
  await page.mouse.move(bounds.x + bounds.width * 0.60, start.y);
  await expect(canvas).toHaveAttribute("data-drag-lift-active", "true");
  await page.mouse.up();

  await expect(canvas).toHaveAttribute("data-drag-lift-active", "false");
  await expect(slotCount).toHaveText("2 / 12");
  await expect(page.getByRole("button", { name: "元に戻す" })).toBeEnabled();
});

test("Pixi cancels an active drag when the browser loses pointer capture", async ({ page }) => {
  await page.setViewportSize({ width: 1680, height: 940 });
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: /ラーメン制作モード（自由制作）/ }).click();

  const dish = page.locator(".dish-canvas");
  const canvas = page.locator(".dish-canvas canvas");
  await expect(dish).toHaveAttribute("data-dish-assets-loaded", "true");
  const bounds = await canvas.boundingBox();
  if (!bounds) throw new Error("dish_canvas_bounds_missing");
  const slotCount = page.locator(".dish-heading .slot-counter");
  const onionCard = page.locator(".ingredient-panel").getByRole("button", { name: /潮凪の玉ねぎ/ });
  await onionCard.dragTo(canvas, { targetPosition: { x: bounds.width * 0.52, y: bounds.height * 0.49 } });
  await expect(slotCount).toHaveText("2 / 12");

  await page.mouse.move(bounds.x + bounds.width * 0.5, bounds.y + bounds.height * 0.5);
  await page.mouse.down();
  await expect(canvas).toHaveAttribute("data-drag-lift-active", "true");
  await canvas.evaluate((element) => element.dispatchEvent(new PointerEvent("lostpointercapture", {
    bubbles: true,
    pointerId: 1,
  })));

  await expect(canvas).toHaveAttribute("data-drag-lift-active", "false");
  await page.mouse.up();
  await expect(slotCount).toHaveText("2 / 12");
  await expect(page.getByRole("button", { name: "やり直す" })).toBeDisabled();
});

test("Pixi cancels an active drag before rebuilding the scene after a recipe edit", async ({ page }) => {
  await page.setViewportSize({ width: 1680, height: 940 });
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: /ラーメン制作モード（自由制作）/ }).click();

  const dish = page.locator(".dish-canvas");
  const canvas = page.locator(".dish-canvas canvas");
  await expect(dish).toHaveAttribute("data-dish-assets-loaded", "true");
  const bounds = await canvas.boundingBox();
  if (!bounds) throw new Error("dish_canvas_bounds_missing");
  const slotCount = page.locator(".dish-heading .slot-counter");
  const onionCard = page.locator(".ingredient-panel").getByRole("button", { name: /潮凪の玉ねぎ/ });
  await onionCard.dragTo(canvas, { targetPosition: { x: bounds.width * 0.52, y: bounds.height * 0.49 } });
  await expect(slotCount).toHaveText("2 / 12");

  await page.mouse.move(bounds.x + bounds.width * 0.5, bounds.y + bounds.height * 0.5);
  await page.mouse.down();
  await expect(canvas).toHaveAttribute("data-drag-lift-active", "true");
  const scallionCard = page.locator(".ingredient-panel").getByRole("button", { name: "青ねぎ" });
  await scallionCard.evaluate((element) => (element as HTMLButtonElement).click());
  await expect(slotCount).toHaveText("3 / 12");
  await expect(dish).toHaveAttribute("data-toppings-loaded", "true");
  await expect(canvas).toHaveAttribute("data-drag-lift-active", "false");

  await page.mouse.up();
  await expect(slotCount).toHaveText("3 / 12");
  const restart = { x: bounds.x + bounds.width * 0.5, y: bounds.y + bounds.height * 0.5 };
  await page.mouse.move(restart.x, restart.y);
  await page.mouse.down();
  await expect(canvas).toHaveAttribute("data-drag-lift-active", "true");
  await page.mouse.move(restart.x + bounds.width * 0.04, restart.y);
  await page.mouse.up();
  await expect(canvas).toHaveAttribute("data-drag-lift-active", "false");
  await expect(page.getByRole("button", { name: "元に戻す" })).toBeEnabled();
});
