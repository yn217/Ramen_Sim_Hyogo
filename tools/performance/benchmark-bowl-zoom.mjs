import { chromium } from "@playwright/test";

const [baselineUrl, candidateUrl] = process.argv.slice(2);
if (!baselineUrl || !candidateUrl) {
  throw new Error("Usage: node tools/performance/benchmark-bowl-zoom.mjs <baseline-url> <candidate-url>");
}

const sampleCount = Number(process.env["BOWL_ZOOM_SAMPLES"] ?? 10);
if (!Number.isSafeInteger(sampleCount) || sampleCount < 3) throw new Error("BOWL_ZOOM_SAMPLES must be an integer >= 3");

const browser = await chromium.launch({
  headless: true,
  args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
});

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
    await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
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
  const renderer = await page.evaluate(() => {
    const canvas = document.querySelector('[data-role="bowl-zoom"] .dish-canvas canvas');
    const gl = canvas?.getContext("webgl2") ?? canvas?.getContext("webgl");
    const extension = gl?.getExtension("WEBGL_debug_renderer_info");
    return extension && gl ? gl.getParameter(extension.UNMASKED_RENDERER_WEBGL) : "renderer-info-unavailable";
  });

  await page.close();
  return { label, url, renderer, firstOpenMs, zoomMs, reopenMs, zoomWidth, sameCanvasAfterZoom, sameCanvasAfterReopen };
}

function median(values) {
  const ordered = [...values].sort((left, right) => left - right);
  const rank = (ordered.length - 1) * 0.5;
  const lower = Math.floor(rank);
  return ordered[lower] + (ordered[Math.ceil(rank)] - ordered[lower]) * (rank - lower);
}

function percentile95(values) {
  const ordered = [...values].sort((left, right) => left - right);
  const rank = (ordered.length - 1) * 0.95;
  const lower = Math.floor(rank);
  return ordered[lower] + (ordered[Math.ceil(rank)] - ordered[lower]) * (rank - lower);
}

try {
  const baseline = [];
  const candidate = [];
  for (let sample = 0; sample < sampleCount; sample += 1) {
    if (sample % 2 === 0) {
      baseline.push(await measure("main", baselineUrl));
      candidate.push(await measure("candidate", candidateUrl));
    } else {
      candidate.push(await measure("candidate", candidateUrl));
      baseline.push(await measure("main", baselineUrl));
    }
  }

  const summarize = (runs) => ({
    sampleCount: runs.length,
    renderer: runs[0]?.renderer ?? "unknown",
    runs,
    timingMs: {
      firstOpen: { median: median(runs.map((run) => run.firstOpenMs)), p95: percentile95(runs.map((run) => run.firstOpenMs)) },
      zoom: { median: median(runs.map((run) => run.zoomMs)), p95: percentile95(runs.map((run) => run.zoomMs)) },
      reopen: { median: median(runs.map((run) => run.reopenMs)), p95: percentile95(runs.map((run) => run.reopenMs)) },
    },
  });
  console.log(JSON.stringify({ baseline: summarize(baseline), candidate: summarize(candidate) }, null, 2));
} finally {
  await browser.close();
}
