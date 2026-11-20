import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("#109 impact shot shake coverage", () => {
  it("keeps the viewport cover fixed and moves only the inner shot wrapper", () => {
    const css = readFileSync("src/ui/skin/map/story-shots.css", "utf8");
    const player = readFileSync("src/ui/skin/map/StoryShotPlayer.tsx", "utf8");

    expect(css).toMatch(/\.story-shot\s*\{[^}]*inset:\s*0[^}]*overflow:\s*hidden/);
    expect(css).toContain('.story-shot[data-phase="impact"] .story-shot__shake');
    expect(css).not.toMatch(/\.story-shot\[data-phase="impact"\]\s*\{[^}]*animation:\s*story-shot-shake/);
    expect(player).toMatch(/className="story-shot__shake"\s*>\s*<div key=\{shot\.id\} className="story-shot__frame"/);
  });

  it("disables the inner shake for both reduced-motion controls", () => {
    const css = readFileSync("src/ui/skin/map/story-shots.css", "utf8");
    expect(css).toMatch(/@media\s*\(prefers-reduced-motion:\s*reduce\)[^{]*\{[^}]*\.story-shot__shake[^}]*animation:\s*none/);
    expect(css).toMatch(/\[data-reduced-motion="true"\][^{]*\.story-shot__shake[^}]*animation:\s*none/);
  });
});
