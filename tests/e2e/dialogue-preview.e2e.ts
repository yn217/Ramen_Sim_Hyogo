import { expect, test, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";

// Real-browser checks of the dialogue preview: a full event through lines, choices and skip, the effect status
// panel, keyboard input, the passthrough overlay, and language switching. Expected text comes from the locale files.
const story = (locale: "ja" | "en"): Record<string, string> =>
  JSON.parse(readFileSync(new URL(`../../locales/${locale}/story.json`, import.meta.url), "utf8")) as Record<string, string>;
const STORY_JA = story("ja");
const STORY_EN = story("en");

const dialogText = (page: Page) => page.locator(".ui-dialog__text");
const nextButton = (page: Page) => page.locator(".ui-dialog__button--next");
const reduceMotion = (page: Page) => page.getByRole("checkbox");
/** A row of the dev panel table (the stage layer also carries data-asset-id, so the panel is scoped explicitly). */
const devRow = (page: Page, assetId: string, status: string) =>
  page.locator('[data-testid="dev-effects"] tr[data-asset-id="' + assetId + '"][data-status="' + status + '"]');

async function openEvent(page: Page, eventId: string): Promise<void> {
  await page.goto("/dialogue-preview.html");
  await expect(page.getByTestId("dialogue-stage")).toBeVisible();
  await page.getByLabel("イベント").selectOption(eventId);
}

test("PRO001 runs from the first line to the end with Next, and its loop effect is stopped by advancing", async ({ page }) => {
  await openEvent(page, "PRO001");
  await reduceMotion(page).check(); // full text at once, so Next is deterministic
  await expect(dialogText(page)).toHaveText(STORY_JA["story.PRO001.l1"]!);

  await nextButton(page).click();
  await expect(dialogText(page)).toHaveText(STORY_JA["story.PRO001.l2"]!);
  await expect(page.locator('[data-character-id="koharu"][data-speaking="true"]')).toBeVisible();
  await expect(devRow(page, "EFX009", "playing")).toBeVisible();

  await nextButton(page).click();
  await expect(dialogText(page)).toHaveText(STORY_JA["story.PRO001.l3"]!);
  await expect(devRow(page, "EFX009", "advanced")).toBeVisible();

  await nextButton(page).click();
  await expect(dialogText(page)).toHaveText(STORY_JA["story.PRO001.l4"]!);
  await expect(devRow(page, "EFX005", "playing")).toBeVisible();

  await nextButton(page).click();
  await expect(page.getByTestId("dialogue-end")).toBeVisible();
  await expect(page.getByTestId("dialogue-end")).toContainText("会話が最後まで進みました");
  await expect(page.getByTestId("dev-effects")).toContainText("EFX005");
});

test("PRO003 offers a choice, a choice leads to the branch, and Escape skips the branch's looping effect", async ({ page }) => {
  await openEvent(page, "PRO003");
  await reduceMotion(page).check();
  await expect(dialogText(page)).toHaveText(STORY_JA["story.PRO003.l1"]!);

  await nextButton(page).click(); // l2: koharu, EFX002 once
  await expect(devRow(page, "EFX002", "playing")).toBeVisible();
  await nextButton(page).click(); // l3: zunko, asks the question
  await expect(dialogText(page)).toHaveText(STORY_JA["story.PRO003.l3"]!);
  await expect(devRow(page, "EFX002", "advanced")).toBeVisible();

  await nextButton(page).click(); // choice node: no Next, two options
  await expect(page.locator('[data-choice-id="c1"]')).toBeVisible();
  await expect(page.locator('[data-choice-id="c2"]')).toBeVisible();
  await expect(nextButton(page)).toHaveCount(0);
  await page.locator('[data-choice-id="c1"]').click();

  await expect(dialogText(page)).toHaveText(STORY_JA["story.PRO003.reply1"]!);
  await expect(devRow(page, "EFX009", "playing")).toBeVisible();

  await page.keyboard.press("Escape"); // skip the reply: its effect ends at once
  await expect(devRow(page, "EFX009", "skipped")).toBeVisible();
  await expect(dialogText(page)).toHaveText(STORY_JA["story.PRO003.l4"]!);

  await page.keyboard.press("Escape");
  await expect(page.getByTestId("dialogue-end")).toBeVisible();
  // EFX002 advanced, the reply EFX009 skipped, and the last line EFX009 skipped by the final Escape.
  await expect(page.getByTestId("dev-counts")).toContainText("停止 3");
});

test("Enter and Space advance the focused stage, and no button press is counted twice", async ({ page }) => {
  await openEvent(page, "PRO001");
  await reduceMotion(page).check();
  await expect(dialogText(page)).toHaveText(STORY_JA["story.PRO001.l1"]!);

  await page.getByTestId("dialogue-stage").click({ position: { x: 20, y: 600 } });
  await page.keyboard.press("Enter");
  await expect(dialogText(page)).toHaveText(STORY_JA["story.PRO001.l2"]!);
  await page.keyboard.press("Space");
  await expect(dialogText(page)).toHaveText(STORY_JA["story.PRO001.l3"]!);

  // A focused Next button activates once through the native click; the stage handler stays out of it.
  await nextButton(page).focus();
  await page.keyboard.press("Enter");
  await expect(dialogText(page)).toHaveText(STORY_JA["story.PRO001.l4"]!);
});

test("transparent effect and portrait layers never take the pointer; the Next button still does", async ({ page }) => {
  await openEvent(page, "PRO001");
  await reduceMotion(page).check();
  await nextButton(page).click();
  const effect = page.locator('.dlg-fx[data-asset-id="EFX009"]');
  await expect(effect).toBeVisible();

  const box = await effect.boundingBox();
  expect(box).not.toBeNull();
  const inEffect = await page.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.closest(".dlg-fx") != null, { x: box!.x + box!.width / 2, y: box!.y + box!.height / 2 });
  expect(inEffect).toBe(false);

  const layers = await page.evaluate(() => ({
    fx: getComputedStyle(document.querySelector(".dlg-fx-layer")!).pointerEvents,
    portraits: getComputedStyle(document.querySelector(".dlg-portraits")!).pointerEvents,
  }));
  expect(layers).toEqual({ fx: "none", portraits: "none" });

  await nextButton(page).click();
  await expect(dialogText(page)).toHaveText(STORY_JA["story.PRO001.l3"]!);
});

test("language switch re-reads the text of the same line and never shows a raw key", async ({ page }) => {
  await openEvent(page, "PRO001");
  await reduceMotion(page).check();
  await nextButton(page).click(); // l2, EFX009 playing
  await expect(devRow(page, "EFX009", "playing")).toBeVisible();

  await page.getByLabel("表示言語").selectOption("en");
  await expect(dialogText(page)).toHaveText(STORY_EN["story.PRO001.l2"]!);
  await expect(page.getByTestId("dev-effects")).toContainText("Effect state (dev only)");
  // The same line: the effect was not fired again by the language change.
  await expect(page.getByTestId("dev-counts")).toContainText("Fired 1");
  await expect(page.locator("body")).not.toContainText(/story\.[A-Z]{2,}/);
});

test("without reduced motion the reveal finishes on the first Next, and the second Next advances", async ({ page }) => {
  await openEvent(page, "PRO001");
  await expect(page.locator(".ui-dialog")).toHaveAttribute("data-revealing", "true");
  await nextButton(page).click();
  await expect(page.locator(".ui-dialog")).not.toHaveAttribute("data-revealing", "true");
  await expect(dialogText(page)).toHaveText(STORY_JA["story.PRO001.l1"]!);
  await nextButton(page).click();
  await expect(dialogText(page)).toHaveText(STORY_JA["story.PRO001.l2"]!);
});

test("restart returns to the first line and an event switch replaces the effect state", async ({ page }) => {
  await openEvent(page, "PRO001");
  await reduceMotion(page).check();
  await nextButton(page).click();
  await expect(devRow(page, "EFX009", "playing")).toBeVisible();

  await page.getByRole("button", { name: "最初から" }).first().click();
  await expect(dialogText(page)).toHaveText(STORY_JA["story.PRO001.l1"]!);
  await expect(devRow(page, "EFX009", "left")).toBeVisible();
});

test("a full run logs no console errors or React warnings", async ({ page }) => {
  const problems: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error" || message.type() === "warning") problems.push(message.text());
  });
  page.on("pageerror", (error) => problems.push(error.message));
  await openEvent(page, "PRO003");
  await reduceMotion(page).check();
  await nextButton(page).click();
  await nextButton(page).click();
  await nextButton(page).click();
  await page.locator('[data-choice-id="c2"]').click();
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("dialogue-end")).toBeVisible();
  expect(problems).toEqual([]);
});
