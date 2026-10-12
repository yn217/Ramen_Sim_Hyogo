import { describe, expect, it } from "vitest";
import { describeAutoTasteComment } from "../../src/ui/cooking/taste-memo-view-model.js";
import type { EvaluationResult } from "../../src/systems/cooking/prototype/index.js";

const evaluation = (taste: number, axis = "salty", direction: "high" | "low" = "high"): EvaluationResult => ({
  rulesVersion: "r", flavor: {} as EvaluationResult["flavor"], scores: { taste, texture: 50, visual: 50, novelty: 50, regionalIdentity: 50, costEfficiency: 50 }, totalIngredientCostCoins: 1, topDiagnostic: { axis, direction },
});
const entry = (e: EvaluationResult) => ({ evaluation: e } as never);

describe("auto taste comment", () => {
  it("is empty without an evaluation", () => expect(describeAutoTasteComment(undefined, [])).toEqual({}));
  it("maps the diagnostic to an existing hint key and has no trend without history", () => {
    expect(describeAutoTasteComment(evaluation(60), [])).toEqual({ diagnosticTextKey: "proto.cooking.hint.taste_high_salty" });
  });
  it("reports improvement versus the previous tasting", () => {
    const c = describeAutoTasteComment(evaluation(70), [entry(evaluation(40))]);
    expect(c.trend).toBe("up");
    expect(c.delta).toBeGreaterThan(0);
  });
  it("compares the latest tasting with the one before when the dish is unchanged", () => {
    const now = evaluation(40);
    expect(describeAutoTasteComment(now, [entry(evaluation(70)), entry(now)]).trend).toBe("down");
  });
});
