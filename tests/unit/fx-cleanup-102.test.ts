import { afterEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { preloadImages } from "../../src/ui/skin/map/StoryEventPresentation.js";

class FakeImage { static made: FakeImage[] = []; onload: (() => void) | null = null; onerror: (() => void) | null = null; src = ""; constructor() { FakeImage.made.push(this); } }

describe("#102 preloadImages lifecycle", () => {
  afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); FakeImage.made = []; });

  it("clears its timeout and handlers once every image settles", async () => {
    vi.useFakeTimers(); vi.stubGlobal("Image", FakeImage);
    const done = preloadImages(["a.png", "b.png"], 1200);
    FakeImage.made.forEach((image) => image.onload?.());
    await done;
    expect(vi.getTimerCount()).toBe(0);
    expect(FakeImage.made.every((image) => image.onload === null && image.onerror === null)).toBe(true);
  });

  it("abort resolves immediately, releases the timer, and repeated runs do not accumulate timers", async () => {
    vi.useFakeTimers(); vi.stubGlobal("Image", FakeImage);
    for (let i = 0; i < 5; i += 1) {
      const abort = new AbortController();
      const run = preloadImages(["a.png"], 1200, abort.signal);
      abort.abort();
      await run;
    }
    expect(vi.getTimerCount()).toBe(0);
  });
});

describe("#102 CSS / DOM contracts", () => {
  const read = (path: string) => readFileSync(path, "utf8");
  it("tasting CSS defines each shared fade/bob keyframe once", () => {
    const css = read("src/ui/cooking/tasting-presentation.css") + read("src/ui/fx/tasting-fx.css");
    const names = [...css.matchAll(/@keyframes\s+([\w-]+)/g)].map((m) => m[1]);
    expect(names.filter((n) => n === "tasting-fade-in")).toHaveLength(1);
    expect(names.filter((n) => n === "tasting-bob")).toHaveLength(1);
    expect(new Set(names).size).toBe(names.length);
    for (const gone of ["tasting-dim-in", "tasting-rise", "tasting-fade", "tasting-fx-bob", "t2-in"]) expect(names).not.toContain(gone);
  });
  it("DialogueBox no longer queries the whole document for the Next control", () => {
    expect(read("src/ui/skin/hud/DialogueBox.tsx")).not.toMatch(/document\.querySelector[^(]*\(\s*'\[data-role="story\.dialogue\.next"\]'/);
  });
});

describe("#85 large text covers the new reading text", () => {
  it("has large-text rules for map bubble, backlog and idle hint", () => {
    const css = readFileSync("src/ui/fx/text-size.css", "utf8");
    for (const cls of ["map-bubble-text", "story-backlog-paper", "story-backlog-speaker", "idle-nudge-line"]) expect(css).toContain(`:root[data-large-text="true"] .${cls}`);
    expect(readFileSync("src/ui/skin/map/FiveRegionMapScreen.tsx", "utf8")).toContain("map-bubble-text");
  });
});
