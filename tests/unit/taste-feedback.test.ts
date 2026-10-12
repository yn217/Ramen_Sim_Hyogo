import { describe, expect, it, vi } from "vitest";
import { createTasteFeedback, type TasteFeedbackPolicies } from "../../src/systems/cooking/tasting/taste-feedback.js";
import type { EvaluationResult } from "../../src/systems/cooking/prototype/index.js";

const evaluation: EvaluationResult = {
  rulesVersion: "cooking-prototype-0.1.0",
  flavor: { sweet: 1, salty: 2, sour: 0, bitter: 0, umami: 3, aroma: 2, fat: 1 },
  scores: { taste: 68, texture: 77, visual: 68, novelty: 20, regionalIdentity: 20, costEfficiency: 80 },
  totalIngredientCostCoins: 45,
  topDiagnostic: { axis: "salty", direction: "low" },
};

describe("createTasteFeedback", () => {
  it("returns the existing prototype diagnostic key and structured detail deterministically", () => {
    const first = createTasteFeedback(evaluation);
    expect(createTasteFeedback(evaluation)).toEqual(first);
    expect(first).toEqual({
      rulesVersion: evaluation.rulesVersion,
      diagnostic: { axis: "salty", direction: "low" },
      diagnosticTextKey: "proto.cooking.hint.taste_low_salty",
    });
  });

  it("does not invent a localization key for an unmapped diagnostic", () => {
    const result = createTasteFeedback({ ...evaluation, topDiagnostic: { axis: "unknown-axis", direction: "high" } });
    expect(result.diagnostic).toEqual({ axis: "unknown-axis", direction: "high" });
    expect(result).not.toHaveProperty("diagnosticTextKey");
  });

  it("maps every prototype flavor axis and direction to a localized hint", () => {
    const axes = ["sweet", "salty", "sour", "bitter", "umami", "aroma", "fat"];
    for (const axis of axes) {
      for (const direction of ["low", "high"] as const) {
        const result = createTasteFeedback({ ...evaluation, topDiagnostic: { axis, direction } });
        expect(result.diagnosticTextKey).toBe(`proto.cooking.hint.taste_${direction}_${axis}`);
      }
    }
  });

  it("uses only injected classification and preference policies without mutating evaluation", () => {
    const classifyOverallScore = vi.fn(() => "customer.feedback.prototype.sample");
    const calculatePreferenceDelta = vi.fn(() => 2.5);
    const policies: TasteFeedbackPolicies = { classifyOverallScore, calculatePreferenceDelta };
    const profile = { taste: 1.2 };
    const before = structuredClone(evaluation);
    const result = createTasteFeedback(evaluation, { customerPreference: profile, policies });

    expect(result.overallTextKey).toBe("customer.feedback.prototype.sample");
    expect(result.preferenceScoreDelta).toBe(2.5);
    expect(classifyOverallScore).toHaveBeenCalledWith(evaluation.scores);
    expect(calculatePreferenceDelta).toHaveBeenCalledWith(evaluation.scores, profile);
    expect(evaluation).toEqual(before);
  });

  it("requires an injected preference policy and rejects invalid policy output", () => {
    expect(() => createTasteFeedback(evaluation, { customerPreference: { taste: 1 } }))
      .toThrow("customer_preference_policy_required");
    expect(() => createTasteFeedback(evaluation, {
      customerPreference: {},
      policies: { calculatePreferenceDelta: () => Number.NaN },
    })).toThrow("invalid_preference_score_delta");
  });
});
