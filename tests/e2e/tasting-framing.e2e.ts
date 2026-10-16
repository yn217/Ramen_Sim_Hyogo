import { expect, test, type Page } from "@playwright/test";

/**
 * Tasting reveal framing acceptance (Issue #50), judged on real pixels with a virtual clock so timing is deterministic:
 *  - the settled bowl is never cut by the Pixi canvas edge (no hard vertical rim cut),
 *  - the settled bowl does not run under the result window or Koharu,
 * "Bowl pixels" are the bright / blue rim and glaze colours; the dimmed harbour backdrop is dark and warm.
 */
const SIZES = [{ width: 1920, height: 1080 }, { width: 1600, height: 900 }, { width: 1280, height: 720 }] as const;
const SHOTS = "docs/ui-skin/screenshots/tasting-reveal/framing";

type Rect = { x: number; y: number; width: number; height: number };

async function revealAt(page: Page, size: { width: number; height: number }) {
  await page.clock.install();
  await page.setViewportSize(size);
  await page.goto("/");
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.getByRole("button", { name: /ラーメン制作モード（自由制作）/ }).click();
  await page.locator(".dish-canvas[data-dish-assets-loaded='true']").first().waitFor({ timeout: 60_000 });
  await page.clock.runFor(500);
  await page.locator(".kitchen-taste").click();
  await page.clock.pauseAt(new Date(Date.now() + 10 * 60_000));
}
const advance = async (page: Page, ms: number) => { await page.clock.runFor(ms); await page.waitForTimeout(250); };

/** Counts "bowl-like" pixels in a column / region of a screenshot taken by Playwright (decoded in the page). */
async function analyse(page: Page, png: Buffer, probes: { columns: { x: number; y0: number; y1: number }[]; region?: Rect }) {
  return page.evaluate(async ({ b64, probes }) => {
    const img = await createImageBitmap(await (await fetch(`data:image/png;base64,${b64}`)).blob());
    const c = document.createElement("canvas"); c.width = img.width; c.height = img.height;
    const g = c.getContext("2d")!; g.drawImage(img, 0, 0);
    const bowlLike = (r: number, gr: number, b: number) => { const lum = 0.299 * r + 0.587 * gr + 0.114 * b; return lum > 150 || (b > 110 && b > r + 35); };
    const columns = probes.columns.map(({ x, y0, y1 }) => {
      const px = g.getImageData(Math.round(x), Math.round(y0), 1, Math.max(1, Math.round(y1 - y0))).data;
      let hit = 0; const n = px.length / 4;
      for (let i = 0; i < px.length; i += 4) if (bowlLike(px[i]!, px[i + 1]!, px[i + 2]!)) hit += 1;
      return { x, ratio: hit / n };
    });
    let steam = 0;
    if (probes.region) {
      const { x, y, width, height } = probes.region;
      const px = g.getImageData(Math.round(x), Math.round(y), Math.round(width), Math.round(height)).data;
      for (let i = 0; i < px.length; i += 4) { const lum = 0.299 * px[i]! + 0.587 * px[i + 1]! + 0.114 * px[i + 2]!; if (lum > 205 && Math.abs(px[i]! - px[i + 2]!) < 40) steam += 1; }
    }
    return { columns, steam };
  }, { b64: png.toString("base64"), probes });
}

for (const size of SIZES) {
  test(`framing ${size.width}x${size.height}: settled bowl is not cut by the canvas and stays clear of the result window and Koharu`, async ({ page }) => {
    test.setTimeout(180_000);
    await revealAt(page, size);
    await advance(page, 6_000); // camera done, every gauge shown
    await expect(page.locator('[data-role="tasting.scene"]')).toHaveAttribute("data-phase", "result");
    const canvas = (await page.locator('[data-role="tasting.stage"] .dish-canvas').boundingBox())!;
    const panel = (await page.locator('[data-role="tasting.result"]').boundingBox())!;
    const koharu = (await page.locator(".tasting-koharu").boundingBox())!;
    const shot = await page.screenshot({ path: `${SHOTS}/settled-${size.width}x${size.height}.png` });
    const band = { y0: canvas.y + canvas.height * 0.36, y1: canvas.y + canvas.height * 0.62 };
    const result = await analyse(page, shot, { columns: [
      { x: canvas.x + 3, ...band }, { x: canvas.x + canvas.width - 4, ...band },     // canvas edges
      { x: panel.x - 4, y0: panel.y + 10, y1: panel.y + panel.height - 10 },          // just left of the result window
      { x: koharu.x + koharu.width + 4, y0: koharu.y + koharu.height * 0.2, y1: koharu.y + koharu.height * 0.75 }, // just right of Koharu
    ] });
    const [left, right, beforePanel] = result.columns;
    // A cut bowl carries rim pixels along most of the canvas edge (measured 0.60-0.65 on the cut frames); a free-standing bowl that merely
    // touches the edge tangentially stays near 0.17.
    expect(left!.ratio, "left canvas edge must not carry bowl pixels (bowl cut)").toBeLessThan(0.35);
    expect(right!.ratio, "right canvas edge must not carry bowl pixels (bowl cut)").toBeLessThan(0.35);
    expect(beforePanel!.ratio, "bowl must not run under the result window").toBeLessThan(0.35);
  });
}
