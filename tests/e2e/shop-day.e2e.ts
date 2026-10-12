import { expect, test } from "@playwright/test";

// One real-browser day through the shop preview: advance phases, open the shop once (double click), see results, close the day.
test("a full shop day: a double-clicked 営業開始 commits once, results show before closing, closing starts day 2", async ({ page }) => {
  await page.goto("/shop-preview.html");
  const status = page.locator("main").getByText(/日 \d+ \/ フェーズ/);
  await expect(status).toContainText("日 1 / フェーズ: explore");
  await expect(status).toContainText("5,000");

  const advance = page.getByRole("button", { name: /フェーズを進める/ });
  await advance.click();
  await expect(status).toContainText("research");
  await advance.click();
  await expect(status).toContainText("service");

  // Rapid double click must commit exactly one service day (idempotent command).
  await page.getByRole("button", { name: "営業開始" }).dblclick();
  await expect(status).toContainText("5,279");
  await expect(page.getByText("所持 27 / 必要 1").first()).toBeVisible();
  await expect(page.getByText("所持 24 / 必要 1")).toHaveCount(0);

  await page.getByRole("button", { name: "結果を見る" }).click();
  await expect(page.getByText("営業の結果（一日を終えると確定します）")).toBeVisible();
  await expect(page.getByText("一日を終えると確定").first()).toBeVisible();
  await expect(page.getByText("¥279").or(page.getByText("279円")).first()).toBeVisible();

  await page.getByRole("button", { name: "一日を終える" }).click();
  await expect(status).toContainText("日 2 / フェーズ: explore");
  await expect(status).toContainText("5,279");
});

test("the English toggle shows the same flow without raw localization keys", async ({ page }) => {
  await page.goto("/shop-preview.html");
  await page.getByRole("button", { name: "English" }).click();
  const advance = page.getByRole("button", { name: /Advance phase/ });
  await advance.click();
  await advance.click();
  await page.getByRole("button", { name: "Open for business" }).click();
  await page.getByRole("button", { name: "See results" }).click();
  const body = await page.locator("main").innerText();
  expect(body).toContain("Daily results");
  expect(body).toContain("Confirmed when the day ends");
  expect(body).not.toMatch(/\b(shop|result|screen|customer|recipe|ingredient)\.[a-z_.]+\b/);
});
