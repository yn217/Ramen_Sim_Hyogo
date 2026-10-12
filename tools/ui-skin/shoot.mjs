import { chromium } from "@playwright/test";
const base = process.argv[2] ?? "http://localhost:5197/ui-preview.html";
const browser = await chromium.launch();
for (const [w, h] of [[1280, 720], [1920, 1080]]) {
  for (const screen of ["cooking", "title", "map", "story", "quests", "journal", "fivemap"]) for (const lang of ["ja", "en"]) {
    const page = await browser.newPage({ viewport: { width: w, height: h } });
    page.on("console", (m) => { if (m.type() === "error") console.log("console.error:", m.text()); });
    await page.goto(`${base}?screen=${screen}&lang=${lang}`);
    await page.waitForTimeout(1500);
    await page.screenshot({ path: `docs/ui-skin/screenshots/${screen}-${w}x${h}-${lang}.png` });
    await page.close();
  }
}
await browser.close();
