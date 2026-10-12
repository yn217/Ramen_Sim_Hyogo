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

import { QuestLog } from "../../src/ui/skin/map/QuestLog.js";
describe("QuestLog", () => {
  it("renders rows as buttons, disables locked ones and shows the tracked quest", () => {
    const row = (id: string, status: "complete" | "active" | "locked", tracked = false) => ({ id, title: id, summary: status === "locked" ? "" : "s", status, progress: 0, target: 1, tracked, regionId: undefined });
    const vm = { rows: [row("a", "complete"), row("b", "active", true), row("c", "locked")], counts: { complete: 1, available: 1, locked: 1, total: 3 }, tracked: row("b", "active", true) };
    const html = renderToString(<QuestLog vm={vm} width={900} labels={{ title: "Q", complete: "Done", available: "A", locked: "L", tracking: "Tracking", track: "Track" }} />);
    expect(html.match(/<button/g)).toHaveLength(3);
    expect(html).toContain('data-role="quest.tracked"');
    expect(html.match(/disabled=""/g)).toHaveLength(1);
  });
});
