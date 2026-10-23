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
    const metrics = await shot.evaluate((element) => {
      const rect = (node: Element) => {
        const box = node.getBoundingClientRect();
        return { x: box.x, y: box.y, width: box.width, height: box.height };
      };
      const shake = element.querySelector(".story-shot__shake");
      const cover = element.closest(".story-transition__cover");
      if (!shake || !cover) throw new Error("impact shot wrapper or cover missing");
      const style = getComputedStyle(element);
      return {
        viewport: { width: innerWidth, height: innerHeight },
        shot: rect(element),
        shake: rect(shake),
        cover: rect(cover),
        overflow: style.overflow,
        background: style.backgroundColor,
      };
    });

    expect(metrics.viewport).toEqual({ width, height });
    expect(metrics.shot).toEqual({ x: 0, y: 0, width, height });
    expect(metrics.cover).toEqual({ x: 0, y: 0, width, height });
    expect(metrics.overflow).toBe("hidden");
    expect(metrics.background).toBe("rgb(18, 10, 5)");
    expect(Math.abs(metrics.shake.x) + Math.abs(metrics.shake.y)).toBeGreaterThan(0);
  });
}
