import { chromium } from "@playwright/test";
const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
await p.goto(`http://localhost:5197/ui-preview.html?screen=fivemap&lang=ja&save=shot-${Date.now()}`); await p.waitForTimeout(800);
await p.locator('[data-region-id="region.aoko"]').click();
await p.locator('[data-role="map.detail"] button').nth(2).click();
await p.locator('[data-role="story.dialogue.next"]').click(); await p.waitForTimeout(300);
await p.screenshot({ path: "docs/ui-skin/screenshots/fivemap-dialogue-1920x1080-ja.png" });
await b.close();
