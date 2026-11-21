import { describe, expect, it } from "vitest";
import ingredientsJson from "../../../data/ingredients/catalog.prototype.json" with { type: "json" };
import techniquesJson from "../../../data/techniques/catalog.prototype.json" with { type: "json" };
import rulesJson from "../../../data/balance/cooking-prototype-rules.json" with { type: "json" };
import examplesJson from "../../../data/recipes/examples.prototype.json" with { type: "json" };
import configJson from "../../../data/balance/simulation-config.json" with { type: "json" };
import { createPrototypeCatalog, evaluateRecipe, type PrototypeRecipe, type PrototypeRules } from "../../../src/systems/cooking/prototype/index.js";
import {
  formatReportMarkdown,
  runBalanceSimulation,
  validateConfig,
  validateScenario,
  type BalanceScenario,
  type SimulationConfig,
} from "../../../src/systems/balance/simulator.js";

const catalogue = createPrototypeCatalog(ingredientsJson, techniquesJson);
const rules = rulesJson as unknown as PrototypeRules;
const config = configJson as unknown as SimulationConfig;
const examples = examplesJson.recipes as unknown as PrototypeRecipe[];

const scenarioById = (id: string): BalanceScenario => {
  const found = config.scenarios.find((scenario) => scenario.id === id);
  if (!found) throw new Error(`missing scenario ${id}`);
  return found;
};

const run = (scenario: BalanceScenario) => runBalanceSimulation({ catalogue, rules, config, scenario });

describe("BALSIM01 determinism", () => {
  it("rejects an operationally excessive recipe pool size at the config boundary", () => {
    const oversized = structuredClone(config);
    oversized.poolSize = Number.MAX_SAFE_INTEGER;
    expect(() => validateConfig(oversized)).toThrow("invalid_config:poolSize");
  });

  it("returns an identical report for the same commit, seed and rules", () => {
    const first = run(scenarioById("sim.30d.seed1"));
    const second = run(scenarioById("sim.30d.seed1"));
    expect(second).toEqual(first);
    expect(JSON.stringify(second)).toBe(JSON.stringify(first));
  });

  it("records the measurement conditions in the report", () => {
    const report = run(scenarioById("sim.30d.seed2"));
    expect(report.measurement).toMatchObject({ scenarioId: "sim.30d.seed2", seed: 2, gameDays: 30, initialMoney: 1000, scenarioFlags: [], strategyId: "fair_price_top_menu" });
    expect(report.rulesVersion).toContain("cooking-prototype-0.2.0");
    expect(report.rulesVersion).toContain("customer-rules-v1");
    expect(report.rulesVersion).toContain("pricing-rules-v1");
    expect(report.measurement.dataHash).toMatch(/^[0-9a-f]{16}$/);
  });

  it("records initial money and scenario flags so reports retain the complete scenario inputs", () => {
    const base = scenarioById("sim.30d.seed1");
    const report = run(base);
    const changedScenario = { ...base, initialMoney: base.initialMoney + 1, scenarioFlags: ["zero-stock-start"] };
    const changed = run(changedScenario);

    expect(changed.measurement).toMatchObject({
      scenarioId: base.id,
      seed: base.seed,
      gameDays: base.gameDays,
      initialMoney: base.initialMoney + 1,
      scenarioFlags: ["zero-stock-start"],
      strategyId: base.strategyId,
    });
    expect(changed.measurement).not.toEqual(report.measurement);
    expect(changed.warnings).toContain("scenario_flags_unused:zero-stock-start");

    changedScenario.scenarioFlags.push("mutated-after-report");
    expect(changed.measurement.scenarioFlags).toEqual(["zero-stock-start"]);
  });

  it("changes the data hash when the simulation config changes", () => {
    const changed = structuredClone(config);
    changed.poolSize = config.poolSize + 1;
    const base = run(scenarioById("sim.30d.seed1"));
    const other = runBalanceSimulation({ catalogue, rules, config: changed, scenario: scenarioById("sim.30d.seed1") });
    expect(other.measurement.dataHash).not.toBe(base.measurement.dataHash);
  });
});

describe("BALSIM01 invariants across seeds", () => {
  for (const id of ["sim.30d.seed1", "sim.30d.seed2", "sim.30d.seed3"]) {
    it(`keeps stock and money non-negative and reports no soft locks for ${id}`, () => {
      const report = run(scenarioById(id));
      expect(report.completedDays).toBe(30);
      expect(report.negativeInventory).toBe(0);
      expect(report.invariantViolations).toBe(0);
      expect(report.finalMoney).toBeGreaterThanOrEqual(0);
      expect(report.medianMoney).toBeGreaterThanOrEqual(0);
      expect(report.softLocks).toBe(0);
      expect(report.failedServiceDays).toBe(0);
    });
  }

  it("completes a 120-game-day run", () => {
    const report = run(scenarioById("sim.120d.seed5"));
    expect(report.completedDays).toBe(120);
    expect(report.negativeInventory).toBe(0);
    expect(report.invariantViolations).toBe(0);
    expect(report.softLocks).toBe(0);
  });

  it("keeps the zero-cash story recovery scenario playable without granting money", () => {
    const control = run(scenarioById("sim.30d.zero-cash-control"));
    const report = run(scenarioById("sim.30d.zero-cash-rescue"));
    expect(control.completedDays).toBe(30);
    expect(control.softLocks).toBeGreaterThan(0);
    expect(control.stalledDays).toBeGreaterThan(0);
    expect(report.completedDays).toBe(30);
    expect(report.softLocks).toBe(0);
    expect(report.failedServiceDays).toBe(0);
    expect(report.negativeInventory).toBe(0);
    expect(report.invariantViolations).toBe(0);
    expect(report.rescueDays).toBeGreaterThan(0);
    expect(report.rescueUnits).toBeGreaterThan(0);
    expect(report.measurement.strategyId).toBe("fair_price_top_menu_with_daily_rescue");
    expect(report.finalMoney).toBe(report.revenue - report.purchaseSpend);
  });

  it("keeps the aggregate ledger consistent with money and sales", () => {
    const report = run(scenarioById("sim.30d.seed1"));
    expect(report.profit).toBe(report.revenue - report.costOfGoods);
    expect(report.finalMoney).toBe(scenarioById("sim.30d.seed1").initialMoney + report.revenue - report.purchaseSpend);
    expect(report.purchaseSpend).toBeGreaterThan(0);
  });
});

describe("BALSIM01 recipe scoring", () => {
  it("counts every scored recipe in exactly one distribution bucket", () => {
    const report = run(scenarioById("sim.30d.seed1"));
    const total = Object.values(report.scoreDistribution).reduce((sum, count) => sum + count, 0);
    expect(total).toBe(report.recipesScored);
  });

  // Regression guard only: NOT evidence for the acceptance criterion "no dish sticks to 0/100".
  it("does not put every dish at the 0 or 100 bounds", () => {
    const report = run(scenarioById("sim.30d.seed1"));
    expect(report.scoreSaturationShare).toBeLessThan(1);
  });

  // Draft threshold (SATURATION_SHARE = 0.2, not authored in the spec). Currently fails: see report.
  it("keeps the share of 0/100 scores under the draft 20% threshold", () => {
    const report = run(scenarioById("sim.30d.seed1"));
    expect(report.scoreSaturationShare).toBeLessThanOrEqual(0.2);
  });

  it("lowers taste when onion is over-quantity and sweet, and a smaller amount recovers it", () => {
    const base = structuredClone(examples[2]!);
    const onion = (portions: number): PrototypeRecipe => {
      const recipe = structuredClone(base);
      recipe.slots[1] = {
        slotId: 1,
        ingredientId: "ingredient.onion",
        quantityGrams: 40 * portions,
        portion: portions,
        techniqueId: null,
        variantState: "raw",
        visualAssetId: null,
        placement: { x: 0.5, y: 0.5, rotationDeg: 0, scale: 1, locked: false },
      };
      return recipe;
    };
    const heavy = evaluateRecipe(onion(3), catalogue, rules);
    const light = evaluateRecipe(onion(1), catalogue, rules);
    expect(light.scores.taste).toBeGreaterThan(heavy.scores.taste);
    expect(light.flavor.sweet).toBeLessThan(heavy.flavor.sweet);
  });

  it("reports whether bulk toppings dominate the top of the ranking", () => {
    const report = run(scenarioById("sim.30d.seed1"));
    expect(report.bulkDominanceShare).toBeLessThan(0.5);
  });
});

describe("BALSIM01 festivals and summaries", () => {
  it("counts festival outcomes only for days with an entry and labels draft thresholds", () => {
    const report = run(scenarioById("sim.60d.seed4"));
    const tiers = report.festivalOutcomes.champion + report.festivalOutcomes.finalist + report.festivalOutcomes.encouraged;
    expect(tiers).toBe(report.festivalEntries);
    expect(report.festivalEntries + report.festivalWithoutEntry).toBe(2);
    expect(report.warnings).toContain("festival_thresholds_draft");
  });

  it("renders a Markdown summary containing the measurement scenario", () => {
    const scenario = scenarioById("sim.30d.seed1");
    const text = formatReportMarkdown([run({
      ...scenario,
      initialMoney: scenario.initialMoney + 1,
      scenarioFlags: ["zero-stock-start"],
    })]);
    expect(text).toContain("sim.30d.seed1");
    expect(text).toContain("soft locks");
    expect(text).toContain(`- initialMoney: ${scenario.initialMoney + 1}`);
    expect(text).toContain("- scenarioFlags: zero-stock-start");
    expect(formatReportMarkdown([run(scenario)])).toContain("- scenarioFlags: none");
  });

  it("rejects unknown strategies and out-of-range game days", () => {
    const base = scenarioById("sim.30d.seed1");
    expect(() => validateScenario({ ...base, strategyId: "unknown" })).toThrow("unknown_strategy");
    expect(() => validateScenario({ ...base, gameDays: 0 })).toThrow("invalid_scenario:gameDays");
    expect(() => validateScenario({ ...base, gameDays: 366 })).toThrow("invalid_scenario:gameDays");
  });
});
