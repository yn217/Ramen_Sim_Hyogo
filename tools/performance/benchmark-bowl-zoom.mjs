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
  let actionSequence = 0;
  const profiledUrl = new URL(url);
  profiledUrl.searchParams.set("profilePixi", "1");
  await page.goto(profiledUrl.toString());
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
  const measureAction = async (action, clickTarget) => {
    const clickMark = `bowl-zoom:actual-click:${++actionSequence}`;
    const existingMeasures = await page.evaluate(() => performance.getEntriesByType("measure").map((entry) => entry.name));
    await clickTarget.evaluate((element, markName) => {
      element.addEventListener("click", () => performance.mark(markName), { once: true });
    }, clickMark);
    await action();
    const clicked = await page.evaluate((markName) => performance.getEntriesByName(markName, "mark").at(-1)?.startTime ?? performance.now(), clickMark);
    await waitForReady();
    const pixiReady = await page.evaluate(() => performance.now());
    await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    return page.evaluate(({ clicked, pixiReady, existingMeasures }) => {
      const profileId = document.querySelector('[data-role="bowl-zoom"] .dish-canvas')?.getAttribute("data-pixi-profile-id");
      const previous = new Set(existingMeasures);
      const phases = performance.getEntriesByType("measure")
        .filter((entry) => profileId && entry.name.startsWith(`${profileId}:`) && !previous.has(entry.name))
        .map((entry) => ({ phase: entry.name.split(":").slice(1, -1).join(":"), durationMs: Math.round(entry.duration * 100) / 100 }));
      return {
        totalMs: Math.round(performance.now() - clicked),
        afterClickToAssetsReadyMs: Math.round(pixiReady - clicked),
        readyToTwoFramesMs: Math.round(performance.now() - pixiReady),
        pixiProfileId: profileId,
        pixiPhases: phases,
      };
    }, { clicked, pixiReady, existingMeasures });
  };

  const firstOpen = await measureAction(() => openButton.click(), openButton);
  const firstCanvas = await canvas.elementHandle();
  const zoomButton = dialog.getByRole("button", { name: "150%" });
  const zoom = await measureAction(() => zoomButton.click(), zoomButton);
  const sameCanvasAfterZoom = await firstCanvas.evaluate((element) => element.isConnected);
  const zoomWidth = (await canvas.boundingBox())?.width ?? 0;
  await page.keyboard.press("Escape");
  await dialog.waitFor({ state: "detached" });
  const reopen = await measureAction(() => openButton.click(), openButton);
  const sameCanvasAfterReopen = await firstCanvas.evaluate((element) => element.isConnected);
  const renderer = await page.evaluate(() => {
    const canvas = document.querySelector('[data-role="bowl-zoom"] .dish-canvas canvas');
    const gl = canvas?.getContext("webgl2") ?? canvas?.getContext("webgl");
    const extension = gl?.getExtension("WEBGL_debug_renderer_info");
    return extension && gl ? gl.getParameter(extension.UNMASKED_RENDERER_WEBGL) : "renderer-info-unavailable";
  });

  await page.close();
  return { label, url, renderer, firstOpen, zoom, reopen, zoomWidth, sameCanvasAfterZoom, sameCanvasAfterReopen };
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

function timingSummary(values) {
  return { median: median(values), p95: percentile95(values) };
}

function summarizeAction(runs, action) {
  const samples = runs.map((run) => run[action]);
  const phaseNames = [...new Set(samples.flatMap((sample) => sample.pixiPhases.map((phase) => phase.phase)))];
  const pixiPhaseMs = Object.fromEntries(phaseNames.map((phaseName) => [
    phaseName,
    timingSummary(samples.flatMap((sample) => {
      const phase = sample.pixiPhases.find((entry) => entry.phase === phaseName);
      return phase ? [phase.durationMs] : [];
    })),
  ]));
  return {
    totalMs: timingSummary(samples.map((sample) => sample.totalMs)),
    afterClickToAssetsReadyMs: timingSummary(samples.map((sample) => sample.afterClickToAssetsReadyMs)),
    readyToTwoFramesMs: timingSummary(samples.map((sample) => sample.readyToTwoFramesMs)),
    pixiPhaseMs,
  };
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
    timingMs: {
      firstOpen: timingSummary(runs.map((run) => run.firstOpen.totalMs)),
      zoom: timingSummary(runs.map((run) => run.zoom.totalMs)),
      reopen: timingSummary(runs.map((run) => run.reopen.totalMs)),
    },
    actionBreakdown: {
      firstOpen: summarizeAction(runs, "firstOpen"),
      zoom: summarizeAction(runs, "zoom"),
      reopen: summarizeAction(runs, "reopen"),
    },
    runs,
  });
  console.log(JSON.stringify({ baseline: summarize(baseline), candidate: summarize(candidate) }, null, 2));
} finally {
  await browser.close();
}
