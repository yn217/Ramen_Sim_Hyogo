import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { tasteFromPenalty, type PrototypeRules } from "../../src/systems/cooking/prototype/index.js";

const rules = JSON.parse(readFileSync("data/balance/cooking-prototype-rules.json", "utf8")) as PrototypeRules;

describe("taste soft floor (cooking-prototype-0.2.0)", () => {
  it("keeps the linear formula up to the start distance, so golden fixtures are unchanged", () => {
    for (const penalty of [0, 8, 18, 27, 60]) expect(tasteFromPenalty(rules, penalty)).toBe(rules.baseTaste - penalty);
    expect(Math.round(tasteFromPenalty(rules, 27))).toBe(68);
    expect(Math.round(tasteFromPenalty(rules, 18))).toBe(77);
    expect(Math.round(tasteFromPenalty(rules, 8))).toBe(87);
  });
  it("is continuous and strictly decreasing past the start distance", () => {
    const start = rules.tasteSoftFloor!.startDistance;
    expect(tasteFromPenalty(rules, start + 1e-9)).toBeCloseTo(tasteFromPenalty(rules, start), 6);
    let previous = tasteFromPenalty(rules, start);
    for (let penalty = start + 10; penalty <= start + 200; penalty += 10) {
      const value = tasteFromPenalty(rules, penalty);
      expect(value).toBeLessThan(previous);
      expect(value).toBeGreaterThan(0);
      previous = value;
    }
  });
  it("without the rule the legacy linear formula applies", () => {
    const { tasteSoftFloor: _omitted, ...legacy } = rules;
    expect(tasteFromPenalty(legacy as PrototypeRules, 120)).toBe(rules.baseTaste - 120);
  });
});
