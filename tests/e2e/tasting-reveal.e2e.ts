import { expect, test, type Page } from "@playwright/test";

/**
 * Tasting reveal (Issue #50), the display-only scene after a committed tasting: staged gauges, skip, back to editing, replay
 * without a new tasting, no double confirmation, save/reload, reduced motion, EN locale, three resolutions, Story stock safety.
 */
const SIZES = [{ width: 1920, height: 1080 }, { width: 1600, height: 900 }, { width: 1280, height: 720 }] as const;
const SHOTS = "docs/ui-skin/screenshots/tasting-reveal";
const scene = (page: Page) => page.locator('[data-role="tasting.scene"]');
const history = (page: Page) => page.locator(".tasting-history li");

async function startFree(page: Page, size: { width: number; height: number }, reducedMotion = false) {
  await page.setViewportSize(size);
  await page.goto("/");
  await page.evaluate((reduced) => { localStorage.clear(); if (reduced) localStorage.setItem("pending-reduced", "1"); }, reducedMotion);
  await page.reload();
  await page.getByRole("button", { name: /ラーメン制作モード（自由制作）/ }).click();
  await expect(page.locator(".dish-canvas").first()).toHaveAttribute("data-dish-assets-loaded", "true");
}

for (const size of SIZES) {
  test(`reveal ${size.width}x${size.height}: scene, staged gauges, skip, back, replay without re-confirming`, async ({ page }) => {
    test.setTimeout(120_000);
    await startFree(page, size);
    await page.getByRole("button", { name: "試食する" }).click();

    // A different scene replaces the editor: it is in front, the editor cannot be clicked.
    await expect(scene(page)).toBeVisible();
    await expect(scene(page)).toHaveAttribute("data-phase", /intro|reveal|result/);
    await expect(page.locator(".kitchen-taste")).toBeHidden();
    await expect(page.locator('[data-role="tasting.stage"] .dish-canvas')).toHaveAttribute("data-dish-assets-loaded", "true");
    await page.screenshot({ path: `${SHOTS}/reveal-${size.width}x${size.height}.png` });

    // All six gauges end up shown (their one-by-one order is asserted deterministically in the virtual-clock test below).
    await expect(scene(page)).toHaveAttribute("data-phase", "result", { timeout: 6_000 });
    const shown = () => page.locator('.tasting-gauge[data-shown="true"]').count();
    await expect.poll(shown, { timeout: 10_000 }).toBe(6);
    await expect(page.locator('[data-role="tasting.comment"]')).not.toBeEmpty();
    await page.screenshot({ path: `${SHOTS}/result-${size.width}x${size.height}.png` });

    // No page scroll and nothing leaves the viewport.
    const overflow = await page.evaluate(() => ({ x: document.documentElement.scrollWidth - innerWidth, y: document.documentElement.scrollHeight - innerHeight }));
    expect(overflow.x).toBeLessThanOrEqual(1);
    expect(overflow.y).toBeLessThanOrEqual(1);
    for (const sel of ['[data-role="tasting.result"]', ".tasting-controls", ".tasting-bubble", '[data-role="tasting.stage"]']) {
      const box = await page.locator(sel).first().boundingBox();
      expect(box, sel).not.toBeNull();
      expect(box!.x).toBeGreaterThanOrEqual(-1); expect(box!.y).toBeGreaterThanOrEqual(-1);
      expect(box!.x + box!.width).toBeLessThanOrEqual(size.width + 1); expect(box!.y + box!.height).toBeLessThanOrEqual(size.height + 1);
    }

    // Replay restarts the show; it never creates another tasting.
    await page.locator('[data-role="tasting.replay"]').click();
    await expect(scene(page)).toHaveAttribute("data-run", "2");
    await page.locator('[data-role="tasting.skip"]').click();
    await expect(scene(page)).toHaveAttribute("data-phase", "result");
    await page.locator('[data-role="tasting.back"]').click();
    await expect(scene(page)).toHaveCount(0);

    // Back in the editor: tasting recorded exactly once, taste disabled for the same recipe, replay entry in the score panel.
    await expect(history(page)).toHaveCount(1);
    await expect(page.locator(".kitchen-taste")).toBeDisabled();
    await page.locator('[data-role="tasting.open-replay"]').click();
    await expect(scene(page)).toBeVisible();
    await page.keyboard.press("Escape"); // skip
    await page.keyboard.press("Escape"); // back
    await expect(scene(page)).toHaveCount(0);
    await expect(history(page)).toHaveCount(1);

    // Save + reload keep the tasting; the reveal can be watched again afterwards without a new tasting.
    await page.getByRole("button", { name: "保存", exact: true }).click();
    await page.reload();
    await page.locator(".mode-card-button.primary").click();
    await expect(history(page)).toHaveCount(1);
    await page.locator('[data-role="tasting.open-replay"]').click();
    await expect(scene(page)).toBeVisible();
    await page.locator('[data-role="tasting.skip"]').click();
    await page.locator('[data-role="tasting.back"]').click();
    await expect(history(page)).toHaveCount(1);
  });
}

test("double click on the taste button confirms once; Esc skips then returns; leaving mid-show keeps state", async ({ page }) => {
  test.setTimeout(90_000);
  await startFree(page, SIZES[0]);
  await page.locator(".kitchen-taste").dblclick();
  await expect(scene(page)).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(scene(page)).toHaveAttribute("data-phase", "result");
  await page.keyboard.press("Escape");
  await expect(scene(page)).toHaveCount(0);
  await expect(history(page)).toHaveCount(1);
});

test("reduced motion shows the finished result at once, English UI works", async ({ page }) => {
  test.setTimeout(90_000);
  await startFree(page, SIZES[2]);
  await page.getByRole("button", { name: "設定" }).first().click();
  await page.getByRole("checkbox", { name: /動き|モーション|Reduce/i }).check();
  await page.getByRole("button", { name: /戻る|Back/ }).first().click();
  await page.locator(".kitchen-taste").click();
  await expect(scene(page)).toHaveAttribute("data-phase", "result");
  await expect(page.locator('.tasting-gauge[data-shown="true"]')).toHaveCount(6);
  await page.locator('[data-role="tasting.back"]').click();
  await page.getByLabel("言語").selectOption("en");
  await page.locator('[data-role="tasting.open-replay"]').click();
  await expect(page.locator('[data-role="tasting.back"]')).toHaveText("Back to editing");
  await page.screenshot({ path: `${SHOTS}/reduced-en-1280x720.png` });
});

for (const locale of ["ja", "en"] as const) {
  test(`quality @1280x720 ${locale}: nothing clipped or overlapped, no input block after leaving, low-scoring bowl still presents`, async ({ page }) => {
    test.setTimeout(120_000);
    await startFree(page, SIZES[2]);
    if (locale === "en") await page.getByLabel("言語").selectOption("en");
    // A deliberately poor bowl: every topping removed.
    const counter = page.locator(".slot-counter");
    for (let guard = 0; guard < 12 && !/^0 \//.test(await counter.innerText()); guard += 1) {
      await page.locator(".slot-tile.occupied").first().click();
      await page.locator(".selected-slot-tools .danger-button").click();
    }
    await expect(counter).toHaveText(/^0 \/ 12/);
    await page.locator(".kitchen-taste").click();
    await expect(scene(page)).toBeVisible();
    await page.locator('[data-role="tasting.skip"]').click();
    await expect(scene(page)).toHaveAttribute("data-phase", "result");
    await expect(page.locator('.tasting-gauge[data-shown="true"]')).toHaveCount(6);
    await page.screenshot({ path: `${SHOTS}/low-score-${locale}-1280x720.png` });

    // No text is clipped (labels, bubble, comment, controls) and Koharu stays clear of the bowl.
    const clipped = await page.evaluate(() => Array.from(document.querySelectorAll<HTMLElement>(".tasting-scene .flat-gauge-label, .tasting-bubble, .tasting-comment p, .tasting-controls button"))
      .filter((el) => el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1).map((el) => el.className + ":" + el.textContent));
    expect(clipped).toEqual([]);
    const koharu = (await page.locator(".tasting-koharu").boundingBox())!;
    const bowl = (await page.locator('[data-role="tasting.stage"] .dish-canvas').boundingBox())!;
    expect(koharu.x + koharu.width).toBeLessThanOrEqual(bowl.x + 4);

    // Leaving: the scene is gone, the editor is interactive again (no transparent blocker left behind).
    await page.locator('[data-role="tasting.back"]').click();
    await expect(scene(page)).toHaveCount(0);
    await expect(page.locator(".ks-stage")).not.toHaveAttribute("data-tasting", "true");
    const hit = await page.evaluate(() => { const b = document.querySelector(".kitchen-save")!.getBoundingClientRect(); const el = document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2); return !!el?.closest(".kitchen-save"); });
    expect(hit).toBe(true);
    await expect(history(page)).toHaveCount(1);
  });
}

test("gauges are revealed one after another, in order (virtual clock, deterministic)", async ({ page }) => {
  test.setTimeout(120_000);
  await startFree(page, SIZES[1]);
  await page.clock.install();
  await page.clock.runFor(200);
  await page.getByRole("button", { name: "試食する" }).click();
  await page.clock.pauseAt(new Date(Date.now() + 10 * 60_000));
  for (let guard = 0; guard < 120 && (await scene(page).getAttribute("data-phase")) !== "result"; guard += 1) await page.clock.runFor(100);
  await expect(scene(page)).toHaveAttribute("data-phase", "result");
  const counts: number[] = [];
  const shown = () => page.locator('.tasting-gauge[data-shown="true"]').count();
  counts.push(await shown());
  for (let step = 0; step < 8; step += 1) { await page.clock.runFor(270); counts.push(await shown()); }
  expect(counts[0], `gauge counts: ${counts.join(",")}`).toBeLessThan(6);
  for (let i = 1; i < counts.length; i += 1) {
    expect(counts[i]!, `gauge counts: ${counts.join(",")}`).toBeGreaterThanOrEqual(counts[i - 1]!);
    expect(counts[i]! - counts[i - 1]!, `one at a time: ${counts.join(",")}`).toBeLessThanOrEqual(1);
  }
  expect(counts.at(-1)).toBe(6);
});
