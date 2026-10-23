import { expect, test } from "@playwright/test";

const url = (save: string) => `/ui-preview.html?screen=fivemap&lang=ja&save=${save}`;
const viewports = [[1920, 1080], [1600, 900], [1280, 720]] as const;

for (const [width, height] of viewports) {
  test(`${width}x${height}: impact shake stays clipped inside the fixed shot cover`, async ({ page }) => {
    const save = `e2e-shot-shake-${width}-${Date.now()}`;
    await page.setViewportSize({ width, height });
    await page.addInitScript(({ key }) => {
      if (location.protocol !== "http:") return;
      localStorage.setItem(key, JSON.stringify({
        schemaVersion: 1,
        state: {
          completedEventIds: ["PRO001"],
          unlockedIngredientIds: ["ingredient.noodles"],
          unlockedTechniqueIds: [],
          flags: ["flag.story_started"],
          money: 12_340,
          visitedRegions: {},
        },
      }));
    }, { key: save });
    await page.goto(url(save));

    const shot = page.locator('[data-role="story.shot"][data-shot="PRO002_impact"]');
    await expect(shot).toBeVisible({ timeout: 15_000 });
    const metricsHandle = await page.waitForFunction(() => {
      const element = document.querySelector('[data-role="story.shot"][data-shot="PRO002_impact"]');
      const shake = element?.querySelector(".story-shot__shake");
      const caption = element?.querySelector(".story-shot__caption");
      const cover = element?.closest(".story-transition__cover");
      if (!element || !shake || !caption || !cover) return false;
      const rect = (node: Element) => {
        const box = node.getBoundingClientRect();
        return { x: box.x, y: box.y, width: box.width, height: box.height };
      };
      const style = getComputedStyle(element);
      const shotBox = rect(element);
      const shakeBox = rect(shake);
      const moved = Math.abs(shakeBox.x - shotBox.x) + Math.abs(shakeBox.y - shotBox.y) > 0;
      if (!moved) return false;
      return {
        viewport: { width: innerWidth, height: innerHeight },
        shot: shotBox,
        shake: shakeBox,
        shakeTranslate: getComputedStyle(shake).translate,
        caption: rect(caption),
        captionText: caption.textContent?.trim(),
        cover: rect(cover),
        overflow: style.overflow,
        background: style.backgroundColor,
      };
    }, { timeout: 5_000 });
    const metrics = await metricsHandle.jsonValue() as {
      viewport: { width: number; height: number };
      shot: { x: number; y: number; width: number; height: number };
      shake: { x: number; y: number; width: number; height: number };
      shakeTranslate: string;
      caption: { x: number; y: number; width: number; height: number };
      captionText?: string;
      cover: { x: number; y: number; width: number; height: number };
      overflow: string;
      background: string;
    };

    expect(metrics.viewport).toEqual({ width, height });
    expect(metrics.shot).toEqual({ x: 0, y: 0, width, height });
    expect(metrics.cover).toEqual({ x: 0, y: 0, width, height });
    expect(metrics.shakeTranslate).not.toBe("none");
    expect(metrics.captionText).toBeTruthy();
    expect(metrics.caption.x).toBeGreaterThanOrEqual(0);
    expect(metrics.caption.x + metrics.caption.width).toBeLessThanOrEqual(width);
    expect(metrics.overflow).toBe("hidden");
    expect(metrics.background).toBe("rgb(18, 10, 5)");
    expect(Math.abs(metrics.shake.x - metrics.shot.x) + Math.abs(metrics.shake.y - metrics.shot.y)).toBeGreaterThan(0);

    await page.emulateMedia({ reducedMotion: "reduce" });
    await expect.poll(() => shot.evaluate((element) => {
      const shake = element.querySelector(".story-shot__shake");
      if (!shake) throw new Error("impact shake wrapper missing");
      return [getComputedStyle(shake).animationName, getComputedStyle(element, "::after").animationName, getComputedStyle(element, "::after").opacity];
    })).toEqual(["none", "none", "0"]);
  });
}
