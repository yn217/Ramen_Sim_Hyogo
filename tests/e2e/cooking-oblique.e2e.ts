import { expect, test } from "@playwright/test";

test("free cooking: oblique bowl, drag/history, roast, taste/improve, save/reload and 12-slot limit", async ({ page }) => {
  test.setTimeout(90_000); // long end-to-end journey (~45 s with the Pixi oblique render); assertions unchanged
  await page.setViewportSize({ width: 1680, height: 940 });
  await page.goto("/");
  await page.getByRole("button", { name: "設定" }).click();
  await expect(page.locator("#settings-master")).toBeVisible();
  await page.getByRole("button", { name: /戻る/ }).click();
  await page.getByRole("button", { name: "ラーメン制作モード（自由制作）" }).click();

  const dish = page.locator(".dish-canvas");
  await expect(dish).toHaveAttribute("data-bowl-loaded", "true");
  await expect(dish).toHaveAttribute("data-toppings-loaded", "true");
  await expect(dish).toHaveAttribute("data-dish-assets-loaded", "true");
  await page.evaluate(() => {
    const host = document.querySelector<HTMLElement>(".dish-canvas");
    if (!host) throw new Error("dish_canvas_missing");
    const state = window as Window & { __dishTextureLoadStates?: string[] };
    state.__dishTextureLoadStates = [];
    new MutationObserver((records) => {
      for (const record of records) {
        if (record.attributeName === "data-toppings-loaded") {
          state.__dishTextureLoadStates?.push(record.oldValue === "true" ? "false" : "true");
        }
      }
    }).observe(host, { attributes: true, attributeFilter: ["data-toppings-loaded"], attributeOldValue: true });
  });
  const firstUsedSlot = page.locator(".slot-tile.occupied").first();
  await firstUsedSlot.click();
  await expect(firstUsedSlot).toHaveAttribute("aria-pressed", "true");
  await page.evaluate(() => new Promise<void>((resolve) => requestAnimationFrame(() => resolve())));
  expect(await page.evaluate(() => (window as Window & { __dishTextureLoadStates?: string[] }).__dishTextureLoadStates ?? [])).not.toContain("false");
  const canvas = dish.locator("canvas");
  await expect(canvas).toBeVisible();
  await expect(page.locator(".character-panel img")).toBeVisible();
  await expect(page.locator(".top-game-nav")).toBeVisible();
  await expect(page.locator(".ingredient-card")).toHaveCount(6); // category "all": every catalogue ingredient, one page
  await expect(page.locator(".ingredient-card.mock-card .mock-card-image img")).toHaveCount(6);
  await expect(page.locator(".slot-tile")).toHaveCount(12);
  await expect(page.locator(".ks-bubble")).toBeVisible();
  await expect(page.locator(".ks-bubble")).toHaveCSS("border-top-style", "solid");
  await expect(page.locator(".top-game-nav [data-role=\"kitchen.currency\"]")).toHaveText("食材無制限"); // free cooking: label only, no wallet
  await expect(page.locator(".slot-tile")).toHaveCount(12);
  await expect(page.locator(".top-game-nav nav button")).toHaveCount(4);
  const toppingTab = page.getByRole("tab", { name: "具材", exact: true });
  const seasoningTab = page.getByRole("tab", { name: "タレ・調味料" });
  await seasoningTab.click();
  await expect(seasoningTab).toHaveAttribute("aria-selected", "true");
  await toppingTab.click();
  await expect(toppingTab).toHaveAttribute("aria-selected", "true");
  const columns = await page.evaluate(() => [".character-panel", ".ingredient-panel", ".dish-column", ".control-column"].map((selector) => document.querySelector(selector)!.getBoundingClientRect().x));
  expect(columns[0]).toBeLessThan(columns[1]!);
  expect(columns[1]).toBeLessThan(columns[2]!);
  expect(columns[2]).toBeLessThan(columns[3]!);
  await page.screenshot({ path: "docs/screenshots/cooking-workbench-after-skin.png", fullPage: true });

  // A palette card can be dragged directly into the bowl; it occupies one slot at the drop position.
  const bounds = await canvas.boundingBox();
  if (!bounds) throw new Error("dish_canvas_bounds_missing");
  const onionCardForDrop = page.locator(".ingredient-panel").getByRole("button", { name: /潮凪の玉ねぎ/ });
  await onionCardForDrop.dragTo(canvas, { targetPosition: { x: bounds.width * 0.52, y: bounds.height * 0.49 } });
  await expect(page.locator(".slot-counter")).toHaveText("2 / 12");
  await expect(page.locator(".slot-tile.occupied")).toHaveCount(2);
  await page.screenshot({ path: "docs/screenshots/cooking-palette-drop.jpg", type: "jpeg", quality: 85, fullPage: true });
  const octopusCardForDrop = page.locator(".ingredient-panel").getByRole("button", { name: /港のタコ/ });
  await octopusCardForDrop.dragTo(canvas, { targetPosition: { x: bounds.width * 0.52, y: bounds.height * 0.1 } });
  await expect(page.locator(".slot-counter")).toHaveText("2 / 12");
  await page.getByRole("button", { name: "ひとつ戻す" }).click();
  await expect(page.locator(".slot-counter")).toHaveText("1 / 12");
  await page.getByRole("button", { name: "やり直す" }).click();
  await expect(page.locator(".slot-counter")).toHaveText("2 / 12");

  await page.mouse.move(bounds.x + bounds.width * 0.516, bounds.y + bounds.height * 0.4492);
  await page.mouse.down();
  await page.mouse.move(bounds.x + bounds.width * 0.596, bounds.y + bounds.height * 0.4492);
  await page.mouse.up();
  await expect(page.getByRole("button", { name: "ひとつ戻す" })).toBeEnabled();
  await page.getByRole("button", { name: "ひとつ戻す" }).click();
  await expect(page.getByRole("button", { name: "やり直す" })).toBeEnabled();
  await page.getByRole("button", { name: "やり直す" }).click();
  await expect(page.getByRole("button", { name: "ひとつ戻す" })).toBeEnabled();

  await page.locator(".ingredient-panel").getByRole("button", { name: /潮凪の玉ねぎ/ }).click();
  const roast = page.getByRole("button", { name: "ロースト（1回押す）" });
  await expect(roast).toBeEnabled();
  const beforeRoast = await canvas.screenshot();
  await roast.click();
  await expect(roast).toBeDisabled();
  await expect.poll(async () => Buffer.compare(beforeRoast, await canvas.screenshot()), { timeout: 5_000 }).not.toBe(0);

  const taste = page.getByRole("button", { name: "試食する" });
  await taste.click();
  await page.locator('[data-role="tasting.skip"]').click();
  await page.locator('[data-role="tasting.back"]').click();
  await expect(page.getByRole("heading", { name: "試食履歴" })).toBeVisible();
  await expect(taste).toBeDisabled();
  await page.getByRole("button", { name: "多く" }).click(); // the amount changes in portion steps, never in typed grams
  await expect(taste).toBeEnabled();
  const portionAfterChange = await page.locator('[data-role="kitchen.portion"]').innerText();
  await taste.click();
  await page.locator('[data-role="tasting.skip"]').click();
  await page.locator('[data-role="tasting.back"]').click();
  await expect(page.locator(".tasting-history li")).toHaveCount(2);
  await expect(page.locator('[data-role="kitchen.portion"]')).toHaveText(portionAfterChange);
  await page.getByRole("button", { name: "保存", exact: true }).click();

  await page.reload();
  const continueButton = page.locator(".mode-card-button.primary");
  await expect(continueButton).toBeEnabled();
  await continueButton.click();
  await expect(page.locator(".tasting-history li")).toHaveCount(2);
  await page.getByRole("button", { name: /^03 潮凪の玉ねぎ/ }).click();
  await expect(page.locator('[data-role="kitchen.portion"]')).toHaveText(portionAfterChange);

  const onionCard = page.locator(".ingredient-panel").getByRole("button", { name: /潮凪の玉ねぎ/ });
  for (let count = 0; count < 9; count += 1) await onionCard.click();
  await expect(page.locator(".slot-counter")).toHaveText("12 / 12");
  await expect(onionCard).toBeDisabled();
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.locator(".character-panel")).toBeVisible();
  await expect(page.locator(".ingredient-panel")).toBeVisible();
  await expect(page.locator(".dish-column")).toBeVisible();
  await expect(page.locator(".evaluation-panel")).toBeVisible();

  await page.getByRole("button", { name: "設定" }).click();
  const masterVolume = page.locator("#settings-master");
  await masterVolume.evaluate((element) => {
    const input = element as HTMLInputElement;
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set?.call(input, "35");
    input.dispatchEvent(new Event("input", { bubbles: true }));
    input.dispatchEvent(new Event("change", { bubbles: true }));
  });
  await page.locator("#settings-voice").evaluate((element) => {
    const input = element as HTMLInputElement;
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set?.call(input, "40");
    input.dispatchEvent(new Event("input", { bubbles: true }));
    input.dispatchEvent(new Event("change", { bubbles: true }));
  });
  await page.locator("#settings-muted").check();
  await expect(masterVolume).toHaveValue("35");
  await page.getByRole("button", { name: /戻る/ }).click();
  await page.reload();
  await page.locator(".mode-card-button.primary").click();
  await page.getByRole("button", { name: "設定" }).click();
  await expect(page.locator("#settings-master")).toHaveValue("35");
  await expect(page.locator("#settings-voice")).toHaveValue("40");
  await expect(page.locator("#settings-muted")).toBeChecked();
});
