import { describe, expect, it } from "vitest";
import ja from "../../locales/ja/cooking-prototype.json" with { type: "json" };
import en from "../../locales/en/cooking-prototype.json" with { type: "json" };
import { TASTING_AXES, compareTastings, formatDelta, tastingHintKey, tastingTrendKey, type TastingScores } from "../../src/ui/cooking/tasting-compare.js";

const scores = (over: Partial<Record<(typeof TASTING_AXES)[number], number>> = {}): TastingScores => ({ taste: 70, texture: 70, visual: 70, novelty: 70, regionalIdentity: 70, costEfficiency: 70, ...over });

describe("tasting comparison (#82)", () => {
  it("the first tasting has no deltas and says so", () => {
    const result = compareTastings(scores({ novelty: 20 }), undefined);
    expect(result.deltas).toBeNull();
    expect(result.trend).toBe("first");
    expect(result.weakestAxis).toBe("novelty");
  });
  it("reports every axis difference and the overall trend", () => {
    const up = compareTastings(scores({ taste: 80, visual: 60 }), scores());
    expect(up.deltas).toEqual({ taste: 10, texture: 0, visual: -10, novelty: 0, regionalIdentity: 0, costEfficiency: 0 });
    expect(up.trend).toBe("same");
    expect(compareTastings(scores({ taste: 80 }), scores()).trend).toBe("improved");
    expect(compareTastings(scores({ taste: 60 }), scores()).trend).toBe("worse");
  });
  it("weakest axis ties resolve by axis order, deterministically", () => {
    expect(compareTastings(scores(), undefined).weakestAxis).toBe("taste");
    expect(compareTastings(scores({ costEfficiency: 10, novelty: 10 }), undefined).weakestAxis).toBe("novelty");
  });
  it("does not mutate its inputs", () => {
    const current = scores({ taste: 90 });
    const previous = scores();
    const before = JSON.stringify([current, previous]);
    compareTastings(current, previous);
    expect(JSON.stringify([current, previous])).toBe(before);
  });
  it("formats signed deltas with a real minus sign", () => {
    expect([formatDelta(5), formatDelta(-5), formatDelta(0)]).toEqual(["+5", "−5", "±0"]);
  });
  it("every trend and hint key exists in both languages", () => {
    const keys = [...(["first", "improved", "same", "worse"] as const).map(tastingTrendKey), ...TASTING_AXES.map(tastingHintKey), "proto.tasting.delta_label"];
    for (const key of keys) {
      expect((ja as Record<string, string>)[key], `ja ${key}`).toBeTruthy();
      expect((en as Record<string, string>)[key], `en ${key}`).toBeTruthy();
    }
  });
});
