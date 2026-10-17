import { describe, expect, it } from "vitest";
import rankData from "../../data/balance/tasting-rank.json" with { type: "json" };
import { TASTING_RANK_AXES, loadTastingRankConfig, rankTasting, type TastingRankConfig } from "../../src/systems/cooking/tasting/tasting-rank.js";

// TEST FIXTURE ONLY: these numbers exist to exercise the mechanism; they are not balance decisions (BAL01 owns the real ones).
const fixture = { status: "active", ranks: ["SSS", "S", "A", "B", "C"], axisWeights: { taste: 2, texture: 1, visual: 1, novelty: 1, regionalIdentity: 1, costEfficiency: 1 }, thresholds: [90, 80, 65, 50] };
const config = loadTastingRankConfig(fixture) as TastingRankConfig;
const flat = (value: number) => Object.fromEntries(TASTING_RANK_AXES.map((axis) => [axis, value])) as Record<(typeof TASTING_RANK_AXES)[number], number>;

describe("tasting rank (#76)", () => {
  it("the shipped config is pending BAL01: no rank is produced and nothing invented", () => {
    expect(rankData.thresholds).toBeNull();
    expect(rankData.axisWeights).toBeNull();
    expect(loadTastingRankConfig(rankData)).toBeNull();
  });
  it("a score exactly on a threshold earns the higher rank, one below drops", () => {
    expect(rankTasting(flat(90), config).rank).toBe("SSS");
    expect(rankTasting(flat(89.99), config).rank).toBe("S");
    expect(rankTasting(flat(80), config).rank).toBe("S");
    expect(rankTasting(flat(65), config).rank).toBe("A");
    expect(rankTasting(flat(50), config).rank).toBe("B");
    expect(rankTasting(flat(49), config).rank).toBe("C");
    expect(rankTasting(flat(0), config).rankIndex).toBe(4);
    expect(rankTasting(flat(100), config).rankIndex).toBe(0);
  });
  it("weights decide: the heavy axis moves the weighted score and the explanation", () => {
    const strongTaste = { ...flat(60), taste: 100 };
    const weakTaste = { ...flat(100), taste: 0 };
    expect(rankTasting(strongTaste, config).weightedScore).toBeCloseTo((200 + 300) / 7, 5);
    expect(rankTasting(weakTaste, config).weightedScore).toBeCloseTo(500 / 7, 5);
    expect(rankTasting(strongTaste, config).strongestAxis).toBe("taste");
    expect(rankTasting(weakTaste, config).weakestAxis).toBe("taste");
  });
  it("is deterministic and does not mutate its inputs", () => {
    const scores = flat(77);
    const frozen = JSON.stringify([scores, config]);
    expect(rankTasting(scores, config)).toEqual(rankTasting(scores, config));
    expect(JSON.stringify([scores, config])).toBe(frozen);
  });
  it("rejects an active config that is invalid instead of guessing", () => {
    const bad = (patch: object) => () => loadTastingRankConfig({ ...fixture, ...patch });
    expect(bad({ thresholds: [90, 90, 65, 50] })).toThrow("tasting_rank_thresholds_not_descending");
    expect(bad({ thresholds: [90, 80, 65] })).toThrow("invalid_tasting_rank_thresholds");
    expect(bad({ axisWeights: { ...fixture.axisWeights, visual: 0 } })).toThrow("invalid_tasting_rank_weight:visual");
    expect(bad({ ranks: ["S", "S", "A", "B", "C"] })).toThrow("invalid_tasting_rank_labels");
    expect(bad({ ranks: ["S"], thresholds: [] })).toThrow("invalid_tasting_rank_labels");
    expect(() => loadTastingRankConfig(null)).toThrow("invalid_tasting_rank_config");
  });
  it("rejects non-finite scores", () => {
    expect(() => rankTasting({ ...flat(50), taste: Number.NaN }, config)).toThrow("invalid_tasting_score:taste");
  });
  it("status other than active stays pending even with numbers present", () => {
    expect(loadTastingRankConfig({ ...fixture, status: "pending_bal01" })).toBeNull();
  });
});
