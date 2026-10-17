import { expect, test, type Page } from "@playwright/test";
import { bowlLiquidSurfaceInCanvas } from "../../src/ui/cooking/plating-canvas-geometry.js";
import { prototypeVesselForId } from "../../src/ui/cooking/prototype-data.js";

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
    await page.evaluate(() => {
      const root = document.documentElement;
      const observer = new MutationObserver(() => {
        const stage = document.querySelector<HTMLElement>('[data-role="tasting.scene"]');
        if (stage?.dataset.phase === "reveal") root.dataset.tastingRevealSeen = "true";
        if (stage?.dataset.phase === "result" && root.dataset.tastingGaugeCountAtResult === undefined) {
          root.dataset.tastingGaugeCountAtResult = String(stage.querySelectorAll('.tasting-gauge[data-shown="true"]').length);
        }
      });
      observer.observe(document.body, { subtree: true, attributes: true, attributeFilter: ["data-phase"] });
    });
    await page.getByRole("button", { name: "試食する" }).click();

    // A different scene replaces the editor: it is in front, the editor cannot be clicked.
    await expect(scene(page)).toBeVisible();
    await expect(scene(page)).toHaveAttribute("data-phase", /intro|reveal|result/);
    await expect(page.locator(".kitchen-taste")).toBeHidden();
    await expect(page.locator('[data-role="tasting.stage"] .dish-canvas')).toHaveAttribute("data-dish-assets-loaded", "true");
    await expect(page.locator('[data-role="tasting.stage"] .dish-canvas')).toHaveAttribute("data-tasting-steam-loaded", "true");
    await expect(page.locator("html")).toHaveAttribute("data-tasting-reveal-seen", "true");
    await page.waitForTimeout(300); // Let the running camera and sprite-strip steam advance before capturing.
    await page.screenshot({ path: `${SHOTS}/reveal-${size.width}x${size.height}.png` });

    // Gauges appear one after another during the result phase (not all at once).
    await expect(scene(page)).toHaveAttribute("data-phase", "result", { timeout: 6_000 });
    await expect(page.locator("html")).toHaveAttribute("data-tasting-gauge-count-at-result", "0");
    const shown = () => page.locator('.tasting-gauge[data-shown="true"]').count();
    const first = await shown();
    expect(first).toBeLessThan(6);
    await expect.poll(shown, { timeout: 12_000 }).toBe(6);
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

test("missing FX001 falls back to a static completed dish and results", async ({ page }) => {
  test.setTimeout(90_000);
  await startFree(page, SIZES[2]);
  await page.route("**/fx001-steam-strip*.png", (route) => route.abort("failed"));

  await page.locator(".kitchen-taste").click();
  await expect(scene(page)).toBeVisible();
  const stage = page.locator('[data-role="tasting.stage"] .dish-canvas');
  await expect(stage).toHaveAttribute("data-tasting-steam-loaded", "false");
  await expect(stage).toHaveAttribute("data-tasting-static-fallback", "true");
  await expect(stage).toHaveAttribute("data-tasting-reveal-active", "false");
  await expect(scene(page)).toHaveAttribute("data-phase", "result");
  await expect(page.locator(".tasting-gauge[data-shown='true']")).toHaveCount(6, { timeout: 8_000 });
  await expect(page.locator(".tasting-history li")).toHaveCount(1);
});

test("resizing during the reveal preserves progress and completes once", async ({ page }) => {
  test.setTimeout(90_000);
  await startFree(page, SIZES[0]);
  await page.locator(".kitchen-taste").click();
  const stage = page.locator('[data-role="tasting.stage"] .dish-canvas');
  await expect(stage).toHaveAttribute("data-tasting-reveal-progress-ms", /\d+/);
  await expect.poll(async () => Number(await stage.getAttribute("data-tasting-reveal-progress-ms"))).toBeGreaterThan(250);
  const progressBeforeResize = Number(await stage.getAttribute("data-tasting-reveal-progress-ms"));

  await page.setViewportSize(SIZES[1]);
  await expect.poll(async () => Number(await stage.getAttribute("data-tasting-reveal-progress-ms"))).toBeGreaterThanOrEqual(progressBeforeResize);
  await expect(scene(page)).toHaveAttribute("data-phase", "result", { timeout: 8_000 });
  await expect(page.locator(".tasting-history li")).toHaveCount(1);
});

for (const [assetId, vesselId] of [["BWL006", "vessel.divided_platter"], ["BWL007", "vessel.tsukemen_set"]] as const) {
  test(`${assetId} tasting steam follows the primary noodle surface`, async ({ page }) => {
    test.setTimeout(90_000);
    await startFree(page, SIZES[1]);
    // The tsukemen set is only selectable for the explicit tsukemen recipe (a ramen draft is never silently converted).
    if (assetId === "BWL007") await page.getByRole("combobox", { name: "レシピ" }).selectOption("recipe.prototype.tsukemen_trial");
    await page.locator('[data-role="kitchen.bowl-change"]').click();
    await page.locator(`.bowl-card[data-bowl="${assetId}"]`).click();
    await expect(page.locator('[data-role="bowl-select-panel"]')).toHaveCount(0);
    await expect(page.locator(".dish-canvas").first()).toHaveAttribute("data-dish-assets-loaded", "true");

    await page.locator(".kitchen-taste").click();
    const stage = page.locator('[data-role="tasting.stage"] .dish-canvas');
    await expect(stage).toHaveAttribute("data-tasting-steam-loaded", "true");
    const anchors = JSON.parse((await stage.getAttribute("data-tasting-steam-anchors")) ?? "null") as { x: number; y: number }[];
    const steamSize = Number(await stage.getAttribute("data-tasting-steam-size"));
    const bounds = await stage.boundingBox();
    expect(bounds).not.toBeNull();
    const vessel = prototypeVesselForId(vesselId);
    expect(vessel).toBeDefined();
    if (!bounds || !vessel) throw new Error(`missing_stage_or_vessel:${assetId}`);
    const surface = bowlLiquidSurfaceInCanvas(bounds.width, bounds.height, vessel);

    expect(anchors).toHaveLength(3);
    expect(anchors[1]!.x).toBeCloseTo(surface.centerX / bounds.width, 3);
    expect(anchors[1]!.y).toBeCloseTo((surface.centerY - surface.height * 0.08) / bounds.height, 3);
    expect(steamSize).toBeCloseTo(Math.min(250, surface.width * 0.5), 3);
    if (vessel.surfaceRegions) {
      const dipping = bowlLiquidSurfaceInCanvas(bounds.width, bounds.height, prototypeVesselForId("vessel.indigo_bowl")!);
      expect(Math.abs(anchors[1]!.x * bounds.width - dipping.centerX)).toBeGreaterThan(surface.width * 0.2);
    }
    await page.waitForTimeout(350);
    await page.screenshot({ path: `test-results/${assetId.toLowerCase()}-tasting-steam.png` });
  });
}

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
