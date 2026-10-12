import { createTasteFeedback } from "../../systems/cooking/tasting/taste-feedback.js";
import type { EvaluationResult } from "../../systems/cooking/prototype/index.js";
import type { PrototypeCookingSnapshot } from "../../systems/cooking/prototype/session-state.js";

export type ScoreTrend = "up" | "down" | "same";

export interface AutoTasteComment {
  /** Existing `proto.cooking.hint.*` key for the strongest flavour imbalance of the current recipe. */
  diagnosticTextKey?: string;
  /** Mean of the six score axes versus the previous confirmed tasting; undefined when there is nothing to compare. */
  trend?: ScoreTrend;
  delta?: number;
}

export function overallScore(evaluation: EvaluationResult): number {
  const values = Object.values(evaluation.scores);
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

/** Auto comment from the existing evaluation and tasting history. Nothing here is stored or influences scoring. */
export function describeAutoTasteComment(current: EvaluationResult | undefined, history: PrototypeCookingSnapshot["tastingHistory"]): AutoTasteComment {
  if (!current) return {};
  const result: AutoTasteComment = {};
  const key = createTasteFeedback(current).diagnosticTextKey;
  if (key) result.diagnosticTextKey = key;
  const last = history[history.length - 1];
  const previous = history[history.length - 2];
  // Compare the current dish with the latest tasting unless it *is* that tasting, then with the one before it.
  const baseline = last && JSON.stringify(last.evaluation) === JSON.stringify(current) ? previous : last;
  if (baseline) {
    const delta = Math.round((overallScore(current) - overallScore(baseline.evaluation)) * 10) / 10;
    result.delta = delta;
    result.trend = delta > 0 ? "up" : delta < 0 ? "down" : "same";
  }
  return result;
}
