import { expect, test } from "@playwright/test";

test("free cooking keeps an unsaved draft until the player saves or explicitly discards it", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.addInitScript(() => {
    const originalSetItem = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key: string, value: string) {
      if (this === window.localStorage && key === "ramen-sim-hyogo:prototype-cooking:browser-prototype" && sessionStorage.getItem("test:fail-cooking-save") === "true") {
        throw new DOMException("quota exceeded", "QuotaExceededError");
      }
      originalSetItem.call(this, key, value);
    };
  });
  await page.goto("/");
  await page.getByRole("button", { name: "ラーメン制作モード（自由制作）" }).click();
  await expect(page.locator(".slot-counter")).toHaveText("1 / 12");

  // Keep the initial saved recipe intact, then fail only writes to the cooking save slot.
  await page.evaluate(() => sessionStorage.setItem("test:fail-cooking-save", "true"));

  await page.locator(".ingredient-panel").getByRole("button", { name: /潮凪の玉ねぎ/ }).click();
  await expect(page.locator(".slot-counter")).toHaveText("2 / 12");
  await expect(page.locator(".save-indicator")).toHaveAttribute("aria-label", "保存に失敗しました。");

  await page.getByRole("button", { name: /タイトルへ$/ }).click();
  // The Koharu tutorial bubble is also exposed as a dialog and remains visible after the leave prompt closes.
  const dialog = page.locator(".save-confirm-dialog");
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "キャンセル" }).click();
  await expect(dialog).toBeHidden();
  await expect(page.locator(".slot-counter")).toHaveText("2 / 12");

  await page.getByRole("button", { name: /タイトルへ$/ }).click();
  await dialog.getByRole("button", { name: "保存して戻る" }).click();
  await expect(dialog).toBeVisible();
  await expect(page.locator(".slot-counter")).toHaveText("2 / 12");

  const unloadDialogPromise = page.waitForEvent("dialog");
  const navigationPromise = page.goto("about:blank").catch(() => undefined);
  const unloadDialog = await unloadDialogPromise;
  expect(unloadDialog.type()).toBe("beforeunload");
  await unloadDialog.dismiss();
  await navigationPromise;
  await expect(page.locator(".slot-counter")).toHaveText("2 / 12");

  await page.reload();
  const recoveredContinueButton = page.locator(".mode-card-button.primary");
  await expect(recoveredContinueButton).toContainText("つづきから");
  await recoveredContinueButton.click();
  await expect(page.locator(".slot-counter")).toHaveText("2 / 12");

  await page.getByRole("button", { name: /タイトルへ$/ }).click();
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "保存せず戻る" }).click();
  const continueButton = page.locator(".mode-card-button.primary");
  await expect(continueButton).toContainText("つづきから");
  await continueButton.click();
  await expect(page.locator(".slot-counter")).toHaveText("1 / 12");
});

for (const [caseName, corruptSave] of [
  ["malformed JSON", "{invalid cooking save"],
  ["JSON null", "null"],
] as const) {
  test(`free cooking preserves ${caseName} saves until the player confirms starting over`, async ({ page }) => {
    await page.addInitScript((rawSave) => {
      localStorage.setItem("ramen-sim-hyogo:prototype-cooking:browser-prototype", rawSave);
    }, corruptSave);
    await page.goto("/");
    await expect(page.getByText("保存データを読み込めません。新規開始で置き換えることができます。")).toBeVisible();

    const startButton = page.locator(".mode-card-button.primary");
    const cancelOverwritePromise = page.waitForEvent("dialog");
    const cancelClick = startButton.click();
    const cancelOverwrite = await cancelOverwritePromise;
    expect(cancelOverwrite.type()).toBe("confirm");
    await cancelOverwrite.dismiss();
    await cancelClick;
    await expect(page.getByText("保存データを読み込めません。新規開始で置き換えることができます。")).toBeVisible();
    await expect.poll(() => page.evaluate(() => localStorage.getItem("ramen-sim-hyogo:prototype-cooking:browser-prototype"))).toBe(corruptSave);

    const confirmOverwritePromise = page.waitForEvent("dialog");
    const confirmClick = startButton.click();
    const confirmOverwrite = await confirmOverwritePromise;
    await confirmOverwrite.accept();
    await confirmClick;
    await expect(page.locator(".slot-counter")).toHaveText("1 / 12");
    const replacement = await page.evaluate(() => JSON.parse(localStorage.getItem("ramen-sim-hyogo:prototype-cooking:browser-prototype") ?? "null"));
    expect(replacement.schemaVersion).toBe(3);
  });
}
