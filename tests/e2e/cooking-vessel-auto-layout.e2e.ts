import { expect, test } from "@playwright/test";

test("an ordinary selected bowl can auto-arrange a topping using its own normalized surface", async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 900 });
  await page.goto("/");
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.getByRole("button", { name: /ラーメン制作モード（自由制作）/ }).click();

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

  await page.getByRole("button", { name: "おまかせ" }).click();
  await expect.poll(readRecipe).not.toEqual(before);
  const after = await readRecipe();
  expect(after?.vesselId).toBe("vessel.ivory_bowl");
  expect(after?.placement).not.toEqual(before?.placement);
  await expect(page.locator(".dish-canvas")).not.toHaveAttribute("data-vessel-error");
});
