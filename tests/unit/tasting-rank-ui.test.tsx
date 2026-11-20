import { describe, expect, it } from "vitest";
import { renderToString } from "react-dom/server";
import ja from "../../locales/ja/cooking-prototype.json" with { type: "json" };
import en from "../../locales/en/cooking-prototype.json" with { type: "json" };
import rankData from "../../data/balance/tasting-rank.json" with { type: "json" };
import { TastingPresentation } from "../../src/ui/cooking/TastingPresentation.js";

const base = {
  recipe: {} as never,
  reducedMotion: true,
  gauges: [{ axis: "taste", label: "味", value: 70, tone: "red" as const }],
  portraitSrc: "",
  speakerName: "小春",
  lines: { intro: "i", reveal: "r", result: "res", comment: "c" },
  labels: { dialog: "d", stage: "s", skip: "skip", replay: "replay", back: "back", commentTitle: "t" },
  renderStage: () => null,
  onBackToEdit: () => undefined,
};

describe("tasting rank in the result panel (#76)", () => {
  it("renders no rank block while the rank config is pending (no rank prop)", () => {
    expect(renderToString(<TastingPresentation {...base} />)).not.toContain('data-role="tasting.rank"');
  });
  it("renders the badge with the label, index and Koharu's line when a rank is supplied", () => {
    const html = renderToString(<TastingPresentation {...base} rank={{ label: "SSS", index: 0, line: "最高の一杯！" }} />);
    expect(html).toContain('data-role="tasting.rank"');
    expect(html).toContain('data-rank="SSS"');
    expect(html).toContain('data-rank-index="0"');
    expect(html).toContain("最高の一杯！");
  });
  it("every configured rank label has Koharu's line in both languages", () => {
    for (const label of rankData.ranks) {
      expect((ja as Record<string, string>)[`proto.tasting.rank.${label}`], `ja ${label}`).toBeTruthy();
      expect((en as Record<string, string>)[`proto.tasting.rank.${label}`], `en ${label}`).toBeTruthy();
    }
  });
});
