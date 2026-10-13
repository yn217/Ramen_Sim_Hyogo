import { expect, test } from "@playwright/test";

test("palette: category chips filter by attribute, soup/noodle cards do not take slots, aroma is not selectable", async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.goto("/");
  await page.getByRole("button", { name: /ラーメン制作モード（自由制作）/ }).click();
  const cards = page.locator(".ingredient-card");
  const counter = page.locator(".dish-heading .slot-counter");
  await expect(cards).toHaveCount(6);
  await expect(page.locator(".palette-pager")).toContainText("1/1");

  await page.getByRole("tab", { name: "スープ", exact: true }).click();
  await expect(cards).toHaveCount(1);
  const slotsBefore = await counter.innerText();
  await cards.first().click(); // soup card: edits the broth, never a topping slot
  await expect(counter).toHaveText(slotsBefore);

  await page.getByRole("tab", { name: "麺", exact: true }).click();
  await expect(cards).toHaveCount(1);
  await cards.first().click();
  await expect(counter).toHaveText(slotsBefore);

  await page.getByRole("tab", { name: "具材", exact: true }).click();
  await expect(cards).toHaveCount(3);
  await page.getByRole("tab", { name: "タレ・調味料" }).click();
  await expect(cards).toHaveCount(1);

  const aroma = page.getByRole("tab", { name: /香味油/ });
  await expect(aroma).toBeDisabled();
  await expect(aroma).toContainText("準備中");
  await page.screenshot({ path: "docs/ui-skin/screenshots/cooking-ui2/palette-chips-1920x1080.png" });
});
