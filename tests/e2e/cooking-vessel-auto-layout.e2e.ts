import { expect, test } from "@playwright/test";
import { projectBowlPoint } from "../../src/ui/cooking/plating-canvas-geometry.js";
import { prototypeVesselForId } from "../../src/ui/cooking/prototype-data.js";

test("an ordinary selected bowl can auto-arrange a topping using its own normalized surface", async ({ page }) => {
  test.setTimeout(60_000);
  await page.setViewportSize({ width: 1600, height: 900 });
  await page.goto("/");
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.getByRole("button", { name: /ラーメン制作モード（自由制作）/ }).click();
  await page.getByRole("button", { name: "スキップ", exact: true }).click();

  const saveKey = "ramen-sim-hyogo:prototype-cooking:browser-prototype";
  const readRecipe = () => page.evaluate((key) => {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const record = JSON.parse(raw) as { state?: { recipe?: { vesselId?: string; slots?: Array<{ placement?: { x: number; y: number } } | null> } } };
    const slot = record.state?.recipe?.slots?.find(Boolean);
    return { vesselId: record.state?.recipe?.vesselId, placement: slot?.placement ?? null };
  }, saveKey);

  await page.getByRole("button", { name: "器を変える" }).click();
  await page.locator('.bowl-card[data-bowl="BWL002"]').click();
  const before = await readRecipe();
  expect(before?.vesselId).toBe("vessel.ivory_bowl");
  expect(before?.placement).not.toBeNull();
  const host = page.locator(".dish-canvas");
  await expect(host).toHaveAttribute("data-dish-assets-loaded", "true");
  await page.clock.install();
  await page.clock.pauseAt(new Date(Date.now() + 10_000));

  await page.getByRole("button", { name: "おまかせ" }).click();
  await expect.poll(readRecipe).not.toEqual(before);
  const after = await readRecipe();
  expect(after?.vesselId).toBe("vessel.ivory_bowl");
  expect(after?.placement).not.toEqual(before?.placement);
  await expect(host).toHaveAttribute("data-plating-motion-active", "true");
  await page.clock.runFor(20); // let Pixi publish the rebuilt scene's hit transforms
  // The recipe is already saved at its final layout while the sprite is still
  // at its starting position. Grabbing that visible sprite must take priority.
  const bounds = await host.boundingBox();
  const vessel = prototypeVesselForId("vessel.ivory_bowl");
  if (!bounds || !vessel || !before?.placement) throw new Error("missing_plating_geometry");
  const [x, y] = projectBowlPoint(before.placement, bounds.width, bounds.height, vessel);
  await host.screenshot({ path: test.info().outputPath("auto-motion-start.png") });
  await page.mouse.move(bounds.x + x, bounds.y + y);
  await page.mouse.down();
  await expect(host).toHaveAttribute("data-drag-active", "true");
  await expect(host).toHaveAttribute("data-plating-motion-active", "false");
  await page.mouse.move(bounds.x + x + 8, bounds.y + y);
  await page.mouse.up();
  await expect.poll(readRecipe).not.toEqual(after);

  await page.getByRole("button", { name: "おまかせ" }).click();
  const committed = await readRecipe();
  await expect(host).toHaveAttribute("data-plating-motion-active", "true");
  await page.clock.runFor(1000);
  await expect(host).toHaveAttribute("data-plating-motion-active", "false");
  expect(await readRecipe()).toEqual(committed);
  await expect(host).not.toHaveAttribute("data-vessel-error");
});
