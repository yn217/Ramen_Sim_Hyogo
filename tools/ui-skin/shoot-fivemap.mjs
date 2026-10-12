import { chromium } from "@playwright/test";
const base = process.argv[2] ?? "http://localhost:5197/ui-preview.html";
const b = await chromium.launch();
for (const [w, h] of [[1920, 1080], [1280, 720]]) for (const lang of ["ja", "en"]) {
  const p = await b.newPage({ viewport: { width: w, height: h } });
  await p.goto(`${base}?screen=fivemap&lang=${lang}`); await p.waitForTimeout(800);
  await p.locator('[data-region-id="region.aoko"]').click();
  await p.locator('[data-role="map.detail"] button').nth(1).click();
  await p.locator('[data-role="map.detail"] button').nth(2).click();
  const next = p.locator('[data-role="story.dialogue.next"]');
  for (let i = 0; i < 40 && (await next.count()) > 0; i += 1) await next.click();
  await p.mouse.move(5, 5); await p.waitForTimeout(300);
  await p.screenshot({ path: `docs/ui-skin/screenshots/fivemap-selected-${w}x${h}-${lang}.png` });
  await p.close();
}
await b.close();
