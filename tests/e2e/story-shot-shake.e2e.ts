import { expect, test, type Page } from "@playwright/test";

const url = (save: string) => `/ui-preview.html?screen=fivemap&lang=ja&save=${save}`;
const viewports = [[1920, 1080], [1600, 900], [1280, 720]] as const;

async function readOnePrologueEvent(page: Page): Promise<void> {
  const root = page.locator('[data-role="story.transition"]');
  const dialogue = page.locator('[data-role="story.dialogue"]');
  const harvest = page.locator("section", { has: page.getByRole("heading", { name: "収穫タイミング", exact: true }) });
  for (let i = 0; i < 60; i += 1) {
    if (await harvest.count()) {
      await harvest.getByRole("button", { name: "戻る", exact: true }).click();
      return;
    }
    if (await root.count() === 0 || (await root.getAttribute("data-phase")) !== "interactive") return;
    if (await dialogue.count()) {
      const choice = dialogue.locator(".skin-dialogue-choice").first();
      if (await choice.count()) await choice.click();
      else {
        const next = page.locator('[data-role="story.dialogue.next"]');
        if (await next.count()) await next.click();
        else await page.waitForTimeout(50);
      }
      continue;
    }
  }
}

for (const [width, height] of viewports) {
  test(`${width}x${height}: impact shake stays clipped inside the fixed shot cover`, async ({ page }) => {
    const save = `e2e-shot-shake-${width}-${Date.now()}`;
    await page.setViewportSize({ width, height });
    await page.goto(url(save));

    const shot = page.locator('[data-role="story.shot"][data-shot="PRO002_impact"]');
    const root = page.locator('[data-role="story.transition"]');
    await expect(root).toHaveAttribute("data-mode", "cutin");
    await page.keyboard.press("Escape");
    await readOnePrologueEvent(page);
    await expect(root).toBeVisible();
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
    expect(metrics.shot).toEqual(metrics.cover);
    expect(metrics.cover.width).toBe(width);
    expect(metrics.cover.height).toBe(height);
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
