import { chromium } from "@playwright/test";
const base = process.argv[2] ?? "http://localhost:5197/ui-preview.html";
const b = await chromium.launch();
for (const [w, h] of [[1280, 720], [1920, 1080]]) for (const lang of ["ja", "en"]) {
  const p = await b.newPage({ viewport: { width: w, height: h } });
  await p.goto(`${base}?screen=fivemap&lang=${lang}&save=var-${w}-${lang}-${Date.now()}&day=1`);
  await p.waitForTimeout(700);
  await p.locator('[data-role="story.dialogue"] button').first().waitFor();
  await p.getByRole("button", { name: lang === "ja" ? "あとで読む" : "Read later" }).click();
  await p.locator('[data-region-id="region.setsurei"]').click();
  await p.mouse.move(5, 5);
  await p.waitForTimeout(300);
  await p.screenshot({ path: `docs/ui-skin/screenshots/story-journey/variant-${w}x${h}-${lang}.png` });
  await p.close();
}
await b.close();
