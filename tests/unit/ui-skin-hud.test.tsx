import { describe, expect, it } from "vitest";
import { renderToString } from "react-dom/server";
import { StatusGauge } from "../../src/ui/skin/hud/StatusGauge.js";
import { Hud } from "../../src/ui/skin/hud/Hud.js";
import { DialogueBox } from "../../src/ui/skin/hud/DialogueBox.js";
import { Tooltip } from "../../src/ui/skin/hud/Tooltip.js";
import { HUD_STRINGS, createHudTranslate, findMissingHudKeys } from "../../src/ui/skin/hud/strings.js";

const tJa = createHudTranslate("ja");
const tEn = createHudTranslate("en");

const clipOf = (html: string): string => /skin-gauge-fill"[^>]*clip-path:inset\(0 ([\d.]+)% 0 0\)/.exec(html)?.[1] ?? "";

describe("skin HUD", () => {
  it("has no missing dictionary keys between ja and en", () => {
    expect(findMissingHudKeys()).toEqual([]);
    expect(Object.keys(HUD_STRINGS.ja).length).toBeGreaterThan(10);
  });

  it("gauge fill clip and aria-valuenow follow the value", () => {
    const html = [0, 0.5, 1].map((value) => renderToString(<StatusGauge color="red" value={value} labelKey="gauge.stamina" t={tEn} />));
    expect(html.map((h) => Number(clipOf(h)))).toEqual([100, 50, 0]);
    expect(html[0]).toContain('aria-valuenow="0"');
    expect(html[1]).toContain('aria-valuenow="50"');
    expect(html[2]).toContain('aria-valuenow="100"');
    expect(html[1]).toContain('role="meter"');
    expect(html[1]).toContain("Stamina");
  });

  it("clamps out-of-range gauge values and supports all colours", () => {
    expect(renderToString(<StatusGauge color="blue" value={5} labelKey="gauge.mood" t={tEn} />)).toContain('aria-valuenow="100"');
    expect(renderToString(<StatusGauge color="purple" value={-1} labelKey="gauge.mood" t={tEn} />)).toContain('aria-valuenow="0"');
    for (const color of ["red", "blue", "green", "amber", "purple"] as const) {
      expect(renderToString(<StatusGauge color={color} value={0.3} labelKey="gauge.fame" t={tJa} />)).toContain(`data-color="${color}"`);
    }
  });

  it("renders the HUD in ja and en", () => {
    expect(renderToString(<Hud day={3} phase="morning" money={12000} t={tJa} />)).toContain("3日目 / 朝");
    const en = renderToString(<Hud day={3} phase="evening" money={12000} t={tEn} />);
    expect(en).toContain("Day 3 / Evening");
    expect(en).toContain("12,000 yen");
  });

  it("renders the dialogue box with speaker, text, choices and tools", () => {
    const ja = renderToString(<DialogueBox speaker="こはる" text="いらっしゃいませ" choices={[{ id: "a", label: "醤油" }]} t={tJa} />);
    expect(ja).toContain("こはる");
    expect(ja).toContain("いらっしゃいませ");
    expect(ja).toContain("醤油");
    expect(ja).toContain('aria-label="スキップ"');
    const en = renderToString(<DialogueBox text="Welcome" t={tEn} />);
    expect(en).toContain('aria-label="Skip"');
    expect(en).toContain('aria-label="Auto"');
    expect(en).toContain('aria-label="Log"');
  });

  it("renders the tooltip text", () => {
    const html = renderToString(<Tooltip title={tEn("tooltip.default")}>Body</Tooltip>);
    expect(html).toContain('role="tooltip"');
    expect(html).toContain("Hint");
    expect(html).toContain("Body");
  });
});

import { TopMenuTabs } from "../../src/ui/skin/hud/TopMenuTabs.js";
describe("TopMenuTabs", () => {
  it("renders four tabs with real-text labels and marks the selected one", () => {
    const html = renderToString(<TopMenuTabs selected="cooking" labels={{ map: "マップ", cooking: "料理", shop: "お店", festival: "イベント" }} />);
    expect(html.match(/data-role="tab.topMenu"/g)).toHaveLength(4);
    expect(html).toContain("料理");
    expect(html).toContain('aria-pressed="true"');
  });
});
