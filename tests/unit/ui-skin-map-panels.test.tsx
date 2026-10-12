import { describe, expect, it } from "vitest";
import { renderToString } from "react-dom/server";
import { EventBanner, RegionInfoPanel, UI012_REGIONS, UI012_SIZE } from "../../src/ui/skin/map/FixedPanels.js";

describe("UI012 / UI018 fixed panels", () => {
  it("renders React text inside the panel and banner", () => {
    const panel = renderToString(<RegionInfoPanel width={700} title="T" description="D" buttons={[{ label: "a" }, { label: "b" }, { label: "c" }]} />);
    expect(panel).toContain('data-role="panel.regionInfo"');
    expect(panel).toContain(">T<");
    expect(panel.match(/<button/g)).toHaveLength(3);
    expect(renderToString(<EventBanner width={800} title="Fest" />)).toContain("Fest");
  });
  it("keeps every region inside the sheet", () => {
    const all = [UI012_REGIONS.scene, UI012_REGIONS.title, UI012_REGIONS.description, ...UI012_REGIONS.cards, ...UI012_REGIONS.buttons];
    for (const r of all) { expect(r.x + r.w).toBeLessThanOrEqual(UI012_SIZE[0]); expect(r.y + r.h).toBeLessThanOrEqual(UI012_SIZE[1]); }
  });
});
