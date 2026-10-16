/**
 * Display-only comparison of a tasting with the one before it (Issue #82). Pure: it reads two committed evaluations and returns
 * numbers and text keys. It never rescoring, never writes history, and replaying an old tasting compares it with ITS predecessor.
 */
export const TASTING_AXES = ["taste", "texture", "visual", "novelty", "regionalIdentity", "costEfficiency"] as const;
export type TastingAxis = (typeof TASTING_AXES)[number];
export type TastingScores = Readonly<Record<TastingAxis, number>>;

export type TastingTrend = "first" | "improved" | "same" | "worse";

export interface TastingComparison {
  /** Per-axis change against the previous tasting; null on the first tasting. */
  deltas: Readonly<Record<TastingAxis, number>> | null;
  trend: TastingTrend;
  /** Lowest axis (ties resolved by axis order); the hint always points at it. */
  weakestAxis: TastingAxis;
}

export function compareTastings(current: TastingScores, previous: TastingScores | undefined): TastingComparison {
  const weakestAxis = TASTING_AXES.reduce((lowest, axis) => (current[axis] < current[lowest] ? axis : lowest), TASTING_AXES[0]);
  if (!previous) return { deltas: null, trend: "first", weakestAxis };
  const deltas = Object.fromEntries(TASTING_AXES.map((axis) => [axis, current[axis] - previous[axis]])) as Record<TastingAxis, number>;
  const total = TASTING_AXES.reduce((sum, axis) => sum + deltas[axis], 0);
  return { deltas, trend: total > 0 ? "improved" : total < 0 ? "worse" : "same", weakestAxis };
}

/** Locale keys for the trend line and the next-step hint (both languages must define them). */
export const tastingTrendKey = (trend: TastingTrend): string => `proto.tasting.trend.${trend}`;
export const tastingHintKey = (axis: TastingAxis): string => `proto.tasting.hint.${axis}`;

export const formatDelta = (delta: number): string => (delta > 0 ? `+${delta}` : delta < 0 ? `−${Math.abs(delta)}` : "±0");
