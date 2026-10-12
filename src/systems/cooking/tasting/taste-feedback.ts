import type { EvaluationResult } from "../prototype/index.js";

export type PreferenceProfile = Readonly<Record<string, number>>;

/** Caller-owned scoring policy. No production thresholds or customer weights are defined here. */
export interface TasteFeedbackPolicies {
  classifyOverallScore?: (scores: EvaluationResult["scores"]) => string | undefined;
  calculatePreferenceDelta?: (scores: EvaluationResult["scores"], profile: PreferenceProfile) => number;
}

export interface TasteFeedback {
  rulesVersion: string;
  overallTextKey?: string;
  diagnostic: EvaluationResult["topDiagnostic"];
  diagnosticTextKey?: string;
  preferenceScoreDelta?: number;
}

const diagnosticKeys: Readonly<Record<string, string>> = {
  "sweet:low": "proto.cooking.hint.taste_low_sweet",
  "sweet:high": "proto.cooking.hint.taste_high_sweet",
  "salty:low": "proto.cooking.hint.taste_low_salty",
  "salty:high": "proto.cooking.hint.taste_high_salty",
  "sour:low": "proto.cooking.hint.taste_low_sour",
  "sour:high": "proto.cooking.hint.taste_high_sour",
  "bitter:low": "proto.cooking.hint.taste_low_bitter",
  "bitter:high": "proto.cooking.hint.taste_high_bitter",
  "umami:low": "proto.cooking.hint.taste_low_umami",
  "umami:high": "proto.cooking.hint.taste_high_umami",
  "aroma:low": "proto.cooking.hint.taste_low_aroma",
  "aroma:high": "proto.cooking.hint.taste_high_aroma",
  "fat:low": "proto.cooking.hint.taste_low_fat",
  "fat:high": "proto.cooking.hint.taste_high_fat",
};

/** Produces deterministic, localization-key-only tasting feedback; it never changes evaluation scores. */
export function createTasteFeedback(
  evaluation: EvaluationResult,
  options: { customerPreference?: PreferenceProfile; policies?: TasteFeedbackPolicies } = {},
): TasteFeedback {
  const diagnostic = { ...evaluation.topDiagnostic };
  const diagnosticTextKey = diagnosticKeys[`${diagnostic.axis}:${diagnostic.direction}`];
  const result: TasteFeedback = {
    rulesVersion: evaluation.rulesVersion,
    diagnostic,
    ...(diagnosticTextKey ? { diagnosticTextKey } : {}),
  };

  if (options.policies?.classifyOverallScore) {
    const key = options.policies.classifyOverallScore({ ...evaluation.scores });
    if (key !== undefined) {
      if (typeof key !== "string" || !key.trim()) throw new Error("invalid_taste_feedback_localization_key");
      result.overallTextKey = key;
    }
  }

  if (options.customerPreference !== undefined) {
    const calculateDelta = options.policies?.calculatePreferenceDelta;
    if (!calculateDelta) throw new Error("customer_preference_policy_required");
    const delta = calculateDelta({ ...evaluation.scores }, { ...options.customerPreference });
    if (!Number.isFinite(delta)) throw new Error("invalid_preference_score_delta");
    result.preferenceScoreDelta = delta;
  }

  return result;
}
