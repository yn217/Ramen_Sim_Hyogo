import { expect, test } from "@playwright/test";

// This standalone HTML is intentionally not a production build input.
const url = `http://127.0.0.1:${process.env["PW_DEV_PORT"] ?? 5198}/harvest-preview.html`;

test("harvest DEV: miss, retry, three timed hits, locale, responsive canvas and cancel", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto(url);
  await expect(page.locator("#start")).toBeEnabled();
  await expect(page.locator("#meter canvas")).toBeVisible();
  const clockTime = new Date("2030-01-01T00:00:00Z");
  await page.clock.install({ time: clockTime });
  await page.clock.pauseAt(new Date(clockTime.getTime() + 1000));
  await page.locator("#start").click();
  await page.locator("#harvest").click();
  await expect(page.locator("#status")).toHaveAttribute("data-state", "failed");
  await expect(page.locator("#harvest")).toBeDisabled();
  await page.locator("#retry").click();
  await page.clock.runFor(625);
  await page.locator("#harvest").click();
  await expect(page.locator("#progress")).toHaveText("成功 1 / 3");
  await page.clock.runFor(625);
  // Harvest still has focus: Space must not also activate its default button click.
  await page.keyboard.press("Space");
  await expect(page.locator("#progress")).toHaveText("成功 2 / 3");
  await page.clock.runFor(625);
  await page.keyboard.press("Space");
  await expect(page.locator("#status")).toHaveAttribute("data-state", "completed");
  await expect(page.locator("#progress")).toHaveText("成功 3 / 3");
  await page.keyboard.press("Space");
  await expect(page.locator("#progress")).toHaveText("成功 3 / 3");
  await page.locator("#language").selectOption("en");
  await expect(page.getByRole("heading")).toHaveText("Harvest timing — DEV preview");
  await expect(page.locator("#notice")).toContainText("Not connected to Story");
  for (const [width, height] of [[1920, 1080], [1280, 720], [390, 844]] as const) {
    await page.setViewportSize({ width, height });
    await page.clock.runFor(32);
    const canvas = await page.locator("#meter canvas").boundingBox();
    expect(canvas).not.toBeNull();
    expect(canvas!.width).toBeGreaterThan(200);
    expect(canvas!.x + canvas!.width).toBeLessThanOrEqual(width);
  }
  await page.getByRole("button", { name: "Retry", exact: true }).click();
  await page.getByRole("button", { name: "Cancel", exact: true }).click();
  await expect(page.locator("#status")).toHaveAttribute("data-state", "cancelled");
  await expect(page.locator("#harvest")).toBeDisabled();
  expect(errors).toEqual([]);
});
