/**
 * Deterministic rank (SSS / S / A / ...) from a committed tasting evaluation (Issue #76).
 *
 * Pure and read-only: it derives a label from the evaluation snapshot, so replay, save/load and Undo/Redo always show the same
 * rank and nothing is rescored or consumed. The numeric thresholds and axis weights are BAL01 balance decisions and live in
 * data/balance/tasting-rank.json; with them unset, `loadTastingRankConfig` returns null and no rank is shown.
 */
export const TASTING_RANK_AXES = ["taste", "texture", "visual", "novelty", "regionalIdentity", "costEfficiency"] as const;
export type TastingRankAxis = (typeof TASTING_RANK_AXES)[number];

export interface TastingRankConfig {
  /** Best to worst. */
  ranks: readonly string[];
  axisWeights: Readonly<Record<TastingRankAxis, number>>;
  /** Minimum weighted score for every rank except the last (strictly descending, length ranks.length - 1). */
  thresholds: readonly number[];
}

export interface TastingRankResult {
  rank: string;
  /** 0 = best. */
  rankIndex: number;
  weightedScore: number;
  /** The axis that contributed most / least (weight x score), so the result can be explained. */
  strongestAxis: TastingRankAxis;
  weakestAxis: TastingRankAxis;
}

/** Returns null while the config is pending (null thresholds/weights or status not active) and throws on an active config that is invalid. */
export function loadTastingRankConfig(source: unknown): TastingRankConfig | null {
  const doc = source as { status?: unknown; ranks?: unknown; axisWeights?: unknown; thresholds?: unknown } | null;
  if (!doc || typeof doc !== "object") throw new Error("invalid_tasting_rank_config");
  if (doc.axisWeights === null || doc.thresholds === null) return null;
  if (doc.status !== "active") return null;
  const ranks = doc.ranks;
  if (!Array.isArray(ranks) || ranks.length < 2 || ranks.some((rank) => typeof rank !== "string" || rank.trim() === "") || new Set(ranks).size !== ranks.length) throw new Error("invalid_tasting_rank_labels");
  const weights = doc.axisWeights as Record<string, unknown> | undefined;
  if (!weights || typeof weights !== "object") throw new Error("invalid_tasting_rank_weights");
  const axisWeights = {} as Record<TastingRankAxis, number>;
  for (const axis of TASTING_RANK_AXES) {
    const weight = weights[axis];
    if (typeof weight !== "number" || !Number.isFinite(weight) || weight <= 0) throw new Error(`invalid_tasting_rank_weight:${axis}`);
    axisWeights[axis] = weight;
  }
  const thresholds = doc.thresholds;
  if (!Array.isArray(thresholds) || thresholds.length !== ranks.length - 1 || thresholds.some((value) => typeof value !== "number" || !Number.isFinite(value))) throw new Error("invalid_tasting_rank_thresholds");
  for (let index = 1; index < thresholds.length; index += 1) if (!((thresholds[index] as number) < (thresholds[index - 1] as number))) throw new Error("tasting_rank_thresholds_not_descending");
  return { ranks: ranks as string[], axisWeights, thresholds: thresholds as number[] };
}

/** A score exactly on a threshold earns the higher rank (ties resolve upward). Throws on non-finite scores. */
export function rankTasting(scores: Readonly<Record<TastingRankAxis, number>>, config: TastingRankConfig): TastingRankResult {
  let totalWeight = 0;
  let weighted = 0;
  let strongestAxis: TastingRankAxis = TASTING_RANK_AXES[0];
  let weakestAxis: TastingRankAxis = TASTING_RANK_AXES[0];
  let strongest = -Infinity;
  let weakest = Infinity;
  for (const axis of TASTING_RANK_AXES) {
    const score = scores[axis];
    if (!Number.isFinite(score)) throw new Error(`invalid_tasting_score:${axis}`);
    const part = config.axisWeights[axis] * score;
    weighted += part;
    totalWeight += config.axisWeights[axis];
    if (part > strongest) { strongest = part; strongestAxis = axis; }
    if (part < weakest) { weakest = part; weakestAxis = axis; }
  }
  const weightedScore = weighted / totalWeight;
  const earned = config.thresholds.findIndex((threshold) => weightedScore >= threshold);
  const rankIndex = earned === -1 ? config.ranks.length - 1 : earned;
  return { rank: config.ranks[rankIndex]!, rankIndex, weightedScore, strongestAxis, weakestAxis };
}
