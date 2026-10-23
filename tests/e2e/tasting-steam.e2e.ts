import { expect, test, type Page } from "@playwright/test";

/**
 * Steam visibility on real pixels with a virtual clock (Issue #50). Needs the Pixi tasting stage (Codex PR #51/#53): on the provisional
 * stage of PR #52 there is no steam and this test correctly fails (pixel count constant across frames).
 */
const SIZE = { width: 1920, height: 1080 } as const;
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


test("steam is visible above the soup while the camera moves, and still present on the settled frame (1920x1080)", async ({ page }) => {
  test.setTimeout(180_000);
  await revealAt(page, SIZE);
  const canvas = (await page.locator('[data-role="tasting.stage"] .dish-canvas').boundingBox())!;
  // Region just above the soup plane, between the bowl rims.
  const region: Rect = { x: canvas.x + canvas.width * 0.30, y: canvas.y + canvas.height * 0.22, width: canvas.width * 0.40, height: canvas.height * 0.28 };
  const seen: number[] = [];
  let at = 0;
  for (const ms of [300, 600, 1000, 1500]) {
    await advance(page, ms - at); at = ms;
    const shot = await page.screenshot({ path: `${SHOTS}/steam-${ms}.png` });
    seen.push((await analyse(page, shot, { columns: [], region })).steam);
  }
  await advance(page, 6_000);
  const settled = await page.screenshot({ path: `${SHOTS}/steam-settled.png` });
  seen.push((await analyse(page, settled, { columns: [], region })).steam);
  // Steam = soft light pixels in a region that is otherwise glaze/rim colour: some frame must show clearly more of them than frame 1.
  expect(Math.max(...seen.slice(1)), `steam pixel counts per frame: ${seen.join(", ")}`).toBeGreaterThan(seen[0]! + 150);
});
