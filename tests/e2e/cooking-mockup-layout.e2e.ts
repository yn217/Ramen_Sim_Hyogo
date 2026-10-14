import { expect, test, type Page } from "@playwright/test";

/**
 * Latest-mockup layout contract of the cooking screen at the three target resolutions: removed controls stay removed
 * (position buttons, memo, gram inputs), seasoning is a 0..3 count, Koharu is cropped to head-to-waist, the bowl is the biggest
 * region, and no region overlaps another or leaves the viewport.
 */
const SIZES = [{ width: 1920, height: 1080 }, { width: 1600, height: 900 }, { width: 1280, height: 720 }] as const;
const SHOTS = "docs/ui-skin/screenshots/cooking-mockup2";

type Box = { x: number; y: number; width: number; height: number };
const box = async (page: Page, selector: string): Promise<Box> => {
  const rect = await page.locator(selector).first().boundingBox();
  if (!rect) throw new Error(`missing_box:${selector}`);
  return rect;
};
const overlaps = (a: Box, b: Box) => a.x < b.x + b.width - 1 && b.x < a.x + a.width - 1 && a.y < b.y + b.height - 1 && b.y < a.y + a.height - 1;

for (const size of SIZES) {
  test(`mockup layout ${size.width}x${size.height}: removed controls gone, count seasoning, cropped Koharu, bowl is the hero`, async ({ page }) => {
    test.setTimeout(120_000);
    await page.setViewportSize(size);
    await page.goto("/");
    await page.evaluate(() => localStorage.clear());
    await page.reload();
    await page.getByRole("button", { name: /ラーメン制作モード（自由制作）/ }).click();
    const dish = page.locator(".dish-canvas");
    await expect(dish).toHaveAttribute("data-dish-assets-loaded", "true");

    // No page scroll; every region is inside the viewport.
    const overflow = await page.evaluate(() => ({ x: document.documentElement.scrollWidth - innerWidth, y: document.documentElement.scrollHeight - innerHeight }));
    expect(overflow.x).toBeLessThanOrEqual(1);
    expect(overflow.y).toBeLessThanOrEqual(1);
    const regions = { palette: ".ks-palette", right: ".ks-right", seasoning: ".ks-seasoning", tools: ".ks-bowlbar", note: ".ks-dragnote", tabs: ".ks-tabs", sign: ".ks-sign", actions: ".ks-actions", bubble: ".ks-bubble" };
    const boxes: Record<string, Box> = {};
    for (const [name, selector] of Object.entries(regions)) {
      boxes[name] = await box(page, selector);
      expect(boxes[name]!.x, name).toBeGreaterThanOrEqual(-1);
      expect(boxes[name]!.y, name).toBeGreaterThanOrEqual(-1);
      expect(boxes[name]!.x + boxes[name]!.width, name).toBeLessThanOrEqual(size.width + 1);
      expect(boxes[name]!.y + boxes[name]!.height, name).toBeLessThanOrEqual(size.height + 1);
    }
    const names = Object.keys(boxes);
    for (let i = 0; i < names.length; i += 1) for (let j = i + 1; j < names.length; j += 1) {
      expect(overlaps(boxes[names[i]!]!, boxes[names[j]!]!), `${names[i]} overlaps ${names[j]}`).toBe(false);
    }

    // Removed controls stay removed: position buttons, memo / free text, gram inputs.
    await expect(page.getByRole("button", { name: /へ移動|を移動/ })).toHaveCount(0);
    await expect(page.locator(".placement-pad, .placement-adjustment")).toHaveCount(0);
    await expect(page.locator(".ks-stage textarea")).toHaveCount(0);
    await expect(page.locator('.ks-stage input[type="number"]')).toHaveCount(0);
    await expect(page.locator(".ks-stage")).not.toContainText(/味のメモ|分量\s*[（(]g|調味料の量/);
    await expect(page.locator('[data-role="kitchen.dragnote"]')).toContainText("ドラッグ");

    // Koharu: only head to waist (the portrait is clipped by its window and ends above the bubble's lower edge).
    const crop = await box(page, ".ks-portrait-crop");
    const portrait = await box(page, ".ks-portrait-crop img");
    expect(portrait.y + portrait.height).toBeGreaterThan(crop.y + crop.height + 40); // legs are cut away, not drawn
    expect(crop.y + crop.height).toBeLessThanOrEqual(boxes.bubble!.y + boxes.bubble!.height);

    // The bowl is the hero: wider than either side panel and centred between them.
    const canvas = await box(page, ".dish-canvas");
    expect(canvas.width).toBeGreaterThan(boxes.palette!.width * 1.3);
    expect(canvas.width).toBeGreaterThan(boxes.right!.width * 1.1);
    const centre = canvas.x + canvas.width / 2;
    expect(centre).toBeGreaterThan(boxes.palette!.x + boxes.palette!.width);
    expect(centre).toBeLessThan(boxes.right!.x);

    // Seasoning is a 0..3 count: chips, no grams, and it is one undo step that survives save and reload.
    const chip = (n: number) => page.locator(`.ks-count-chip[data-count="${n}"]`);
    await expect(chip(0)).toHaveAttribute("aria-pressed", "true");
    await chip(2).click();
    await expect(chip(2)).toHaveAttribute("aria-pressed", "true");
    await page.getByRole("button", { name: "ひとつ戻す" }).click();
    await expect(chip(0)).toHaveAttribute("aria-pressed", "true");
    await page.getByRole("button", { name: "やり直す" }).click();
    await expect(chip(2)).toHaveAttribute("aria-pressed", "true");
    await chip(3).click();
    await chip(1).click();
    await expect(chip(1)).toHaveAttribute("aria-pressed", "true");
    await page.getByRole("button", { name: "保存", exact: true }).click();
    await page.screenshot({ path: `${SHOTS}/free-${size.width}x${size.height}.png` });
    await page.reload();
    await page.locator(".mode-card-button.primary").click();
    await expect(chip(1)).toHaveAttribute("aria-pressed", "true");
    await chip(0).click();
    await expect(chip(0)).toHaveAttribute("aria-pressed", "true");

    // Selecting a topping shows the portion stepper, not position buttons, and drag still moves it.
    await page.locator(".slot-tile.occupied").first().click();
    await expect(page.locator('[data-role="kitchen.slot-tools"]')).toBeVisible();
    await expect(page.getByRole("button", { name: /へ移動|を移動/ })).toHaveCount(0);
    const before = await page.locator('[data-role="kitchen.portion"]').innerText();
    await page.getByRole("button", { name: "多く" }).click();
    await expect(page.locator('[data-role="kitchen.portion"]')).not.toHaveText(before);
  });
}
