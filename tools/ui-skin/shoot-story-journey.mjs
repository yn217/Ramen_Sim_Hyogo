import { chromium } from "@playwright/test";

// Screenshots of the story-mode journey (1920x1080, ja) for the PR report.
const base = process.argv[2] ?? "http://localhost:5197/ui-preview.html";
const dir = "docs/ui-skin/screenshots/story-journey";
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
const save = `shot-${Date.now()}`;
const snap = async (name) => { await p.waitForTimeout(250); await p.screenshot({ path: `${dir}/${name}.png` }); };
const dlg = p.locator('[data-role="story.dialogue"]');
await p.goto(`${base}?screen=fivemap&lang=ja&save=${save}&day=1`);
await p.waitForTimeout(800);
await snap("01-prologue-start");
let step = 0;
let shotChoice = false;
for (let i = 0; i < 60 && (await dlg.count()) > 0; i += 1) {
  const choice = p.locator('[data-role="story.dialogue"] .skin-dialogue-choice').first();
  if ((await choice.count()) > 0) {
    if (!shotChoice) { await snap("02-prologue-choice"); shotChoice = true; }
    await choice.click();
    continue;
  }
  const next = p.locator('[data-role="story.dialogue.next"]');
  if ((await next.count()) > 0) { step += 1; await next.click(); }
}
await p.mouse.move(5, 5);
await snap("03-map-after-prologue");
await p.locator('[data-region-id="region.shionagi"]').click();
await snap("04-region-selected-season");
await p.locator('[data-region-id="region.setsurei"]').click();
await snap("05-region-selected-setsurei");
await p.locator('[data-region-id="region.aoko"]').click();
await p.locator('[data-role="map.detail"] button', { hasText: "訪れる" }).click();
await p.locator('[data-role="map.detail"] button', { hasText: /^イベント$/ }).click();
await snap("06-event-dialogue");
for (let i = 0; i < 60 && (await dlg.count()) > 0; i += 1) {
  const next = p.locator('[data-role="story.dialogue.next"]');
  if ((await next.count()) > 0) await next.click();
  else await p.locator('[data-role="story.dialogue"] .skin-dialogue-choice').first().click();
}
await p.mouse.move(5, 5);
await snap("07-after-event-reward");
await p.reload();
await p.waitForTimeout(600);
await p.locator('[data-region-id="region.aoko"]').click();
await p.mouse.move(5, 5);
await snap("08-after-reload-resumed");
// save failure notice
await p.evaluate(() => { Storage.prototype.setItem = function failing() { throw new Error("quota_exceeded"); }; });
await p.locator('[data-region-id="region.suishin"]').click();
await p.locator('[data-role="map.detail"] button', { hasText: "訪れる" }).click();
await snap("09-save-failed-notice");
// corrupt save
const p2 = await b.newPage({ viewport: { width: 1920, height: 1080 } });
await p2.goto(`${base}?screen=fivemap&lang=ja&save=shot-corrupt-${Date.now()}`);
await p2.evaluate(() => { const keys = Object.keys(localStorage); });
await p2.evaluate((u) => { localStorage.setItem(new URLSearchParams(location.search).get("save"), "{broken"); }, null);
await p2.reload();
await p2.waitForTimeout(600);
await p2.screenshot({ path: `${dir}/10-corrupt-save-dialog.png` });
await b.close();
console.log("done", step);
