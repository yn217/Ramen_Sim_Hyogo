import { expect, test, type Page } from "@playwright/test";

// Story event start transition (Issues #41/#42): cut-in for the first event (PRO001 unlocks ingredients), portrait for PRO003.
const url = (save: string, lang = "ja") => `/ui-preview.html?screen=fivemap&lang=${lang}&save=${save}`;
const root = (page: Page) => page.locator('[data-role="story.transition"]');
const dialogue = (page: Page) => page.locator('[data-role="story.dialogue"]');

async function readToEnd(page: Page): Promise<void> {
  for (let i = 0; i < 60 && (await dialogue(page).count()) > 0; i += 1) {
    const harvest = page.locator("section", { has: page.getByRole("heading", { name: "収穫タイミング", exact: true }) });
    if (await harvest.count()) {
      await harvest.getByRole("button", { name: "戻る", exact: true }).click();
      continue;
    }
    const choice = page.locator('[data-role="story.dialogue"] .skin-dialogue-choice').first();
    if ((await choice.count()) > 0) { await choice.click(); continue; }
    const next = page.locator('[data-role="story.dialogue.next"]');
    if ((await next.count()) > 0) await next.click();
  }
}

/** Reads one event only: stops as soon as the transition of the next event (or the map) takes over. */
async function readOneEvent(page: Page): Promise<void> {
  for (let i = 0; i < 60; i += 1) {
    const harvest = page.locator("section", { has: page.getByRole("heading", { name: "収穫タイミング", exact: true }) });
    if (await harvest.count()) {
      await harvest.getByRole("button", { name: "戻る", exact: true }).click();
      return;
    }
    if ((await root(page).count()) === 0 || (await root(page).getAttribute("data-phase")) !== "interactive") return;
    const choice = page.locator('[data-role="story.dialogue"] .skin-dialogue-choice').first();
    if ((await choice.count()) > 0) { await choice.click(); continue; }
    await page.locator('[data-role="story.dialogue.next"]').click({ timeout: 2000 }).catch(() => undefined);
  }
}

for (const [width, height] of [[1920, 1080], [1600, 900], [1280, 720]] as const) {
  for (const lang of ["ja", "en"] as const) {
    test(`${width}x${height} ${lang}: cut-in card guards input, a click skips to the finished conversation, reward only after reading`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await page.goto(url(`e2e-trans-${lang}-${width}-${Date.now()}`, lang));
      await expect(root(page)).toHaveAttribute("data-mode", "cutin");
      await expect(root(page)).toHaveAttribute("data-preset", "discovery");
      // While covered the conversation cannot be operated and nothing has been rewarded.
      await expect(page.locator('[data-role="story.transition.cover"]')).toBeVisible();
      await expect(page.locator('[data-role="story.reward"]')).toHaveCount(0);
      // Rapid double click on the cover = one skip.
      await page.locator('[data-role="story.transition.cover"]').dblclick();
      await expect(root(page)).toHaveAttribute("data-phase", "interactive");
      await expect(page.locator('[data-role="story.transition.cover"]')).toHaveCount(0);
      await expect(dialogue(page)).toBeVisible();
      await expect(root(page)).toHaveCSS("pointer-events", "none");
      await expect(page.locator('[data-role="story.reward"]')).toHaveCount(0);
      await readToEnd(page);
      await expect(dialogue(page)).toHaveCount(0);
      await expect(root(page)).toHaveCount(0);
    });
  }
}

test("Esc skips the transition without closing the event, and the event still completes once", async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.goto(url(`e2e-trans-esc-${Date.now()}`));
  await expect(page.locator('[data-role="story.transition.cover"]')).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(root(page)).toHaveAttribute("data-phase", "interactive");
  await expect(dialogue(page)).toBeVisible();
  await readToEnd(page);
  // PRO001 -> PRO002 -> PRO003 play in sequence; the plain PRO003 uses the portrait preset (no card, no cut-in).
  await expect(dialogue(page)).toHaveCount(0);
});

test("the plain conversation (PRO003, no unlock) uses the portrait preset", async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.goto(url(`e2e-trans-portrait-${Date.now()}`));
  // PRO001 and PRO002 unlock ingredients (cut-in); PRO003 only sets flags.
  for (let i = 0; i < 2; i += 1) {
    await expect(root(page)).toHaveAttribute("data-mode", "cutin");
    await page.keyboard.press("Escape");
    await expect(root(page)).toHaveAttribute("data-phase", "interactive");
    await readOneEvent(page);
  }
  await expect(root(page)).toHaveAttribute("data-mode", "portrait");
  await expect(root(page)).toHaveAttribute("data-preset", "dialogue");
  await page.keyboard.press("Escape");
  await expect(root(page)).toHaveAttribute("data-phase", "interactive");
  await readToEnd(page);
  await expect(page.locator('[data-role="map.five"]')).toBeVisible();
});

test("reduced motion goes straight to the conversation with no cover", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.goto(url(`e2e-trans-reduced-${Date.now()}`));
  await expect(dialogue(page)).toBeVisible();
  await expect(root(page)).toHaveAttribute("data-phase", "interactive");
  await expect(page.locator('[data-role="story.transition.cover"]')).toHaveCount(0);
  await readToEnd(page);
});

test("left alone, the transition finishes by itself", async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.goto(url(`e2e-trans-auto-${Date.now()}`));
  await expect(root(page)).toHaveAttribute("data-phase", "interactive", { timeout: 6000 });
  await expect(dialogue(page)).toBeVisible();
});
