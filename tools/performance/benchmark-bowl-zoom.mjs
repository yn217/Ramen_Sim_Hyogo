import { chromium } from "@playwright/test";

const [baselineUrl, candidateUrl] = process.argv.slice(2);
if (!baselineUrl || !candidateUrl) {
  throw new Error("Usage: node tools/performance/benchmark-bowl-zoom.mjs <baseline-url> <candidate-url>");
}

const browser = await chromium.launch({ headless: true });

async function measure(label, url) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  await page.goto(url);
  await page.getByRole("button", { name: /ラーメン制作モード（自由制作）/ }).click();

  const openButton = page.getByRole("button", { name: "拡大表示" });
  const dialog = page.locator('[data-role="bowl-zoom"]');
  const canvas = dialog.locator(".dish-canvas canvas");
  const ready = dialog.locator(".dish-canvas");
  const waitForReady = async () => {
    await dialog.waitFor({ state: "visible" });
    await canvas.waitFor({ state: "visible" });
    await ready.waitFor({ state: "visible" });
    await page.waitForFunction(() => document.querySelector('[data-role="bowl-zoom"] .dish-canvas')?.getAttribute("data-toppings-loaded") === "true");
  };
  const measureAction = async (action) => {
    const started = await page.evaluate(() => performance.now());
    await action();
    await waitForReady();
    return Math.round((await page.evaluate(() => performance.now())) - started);
  };

  const firstOpenMs = await measureAction(() => openButton.click());
  const firstCanvas = await canvas.elementHandle();
  const zoomMs = await measureAction(() => dialog.getByRole("button", { name: "150%" }).click());
  const sameCanvasAfterZoom = await firstCanvas.evaluate((element) => element.isConnected);
  const zoomWidth = (await canvas.boundingBox())?.width ?? 0;
  await page.keyboard.press("Escape");
  await dialog.waitFor({ state: "detached" });
  const reopenMs = await measureAction(() => openButton.click());
  const sameCanvasAfterReopen = await firstCanvas.evaluate((element) => element.isConnected);

  await page.close();
  return { label, url, firstOpenMs, zoomMs, reopenMs, zoomWidth, sameCanvasAfterZoom, sameCanvasAfterReopen };
}

function median(values) {
  const ordered = [...values].sort((left, right) => left - right);
  return ordered[Math.floor(ordered.length / 2)];
}

try {
  const baseline = [];
  const candidate = [];
  for (let sample = 0; sample < 3; sample += 1) {
    if (sample % 2 === 0) {
      baseline.push(await measure("main", baselineUrl));
      candidate.push(await measure("candidate", candidateUrl));
    } else {
      candidate.push(await measure("candidate", candidateUrl));
      baseline.push(await measure("main", baselineUrl));
    }
  }

  const summarize = (runs) => ({
    runs,
    medianMs: {
      firstOpen: median(runs.map((run) => run.firstOpenMs)),
      zoom: median(runs.map((run) => run.zoomMs)),
      reopen: median(runs.map((run) => run.reopenMs)),
    },
  });
  console.log(JSON.stringify({ baseline: summarize(baseline), candidate: summarize(candidate) }, null, 2));
} finally {
  await browser.close();
}
