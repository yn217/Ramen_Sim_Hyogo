/**
 * ECO02 ContestJudge (renderer-neutral domain logic).
 *
 * Interprets an already-confirmed TasteScore against a contest definition's axis
 * weights and tier thresholds. It never re-evaluates the recipe, never mutates the
 * TasteScore, and has no randomness or clock dependency, so the same input always
 * yields the same result.
 *
 * Interpretation notes (minimal; the spec does not yet define these values):
 * - Taste axis = TasteScore.total, which is already on the 0..100 scale.
 *   TasteScore.umami/salt/aroma/texture are raw flavor sums (not normalized 0..100),
 *   so they are deliberately NOT used for contest scoring.
 * - visual, novelty, regionalIdentity and costEfficiency are caller-supplied normalized
 *   0..100 scores from other systems. A weighted axis with no supplied score counts as 0
 *   and is reported in `missingAxes` (never throws, so progression is never blocked).
 * - Weights are relative: the weighted mean is divided by the sum of all weights.
 *   The weight sum must be greater than 0. Missing weights are 0.
 * - Tier thresholds are not authored yet (see data/events/contest-outcomes.json notes).
 *   They are supplied by the caller through ContestDefinition.tiers and compared against
 *   the rounded integer score.
 * - Every tier progresses to the next story step (FIN003) and the contest is retryable.
 *   The encouraged tier is a normal result, not a failure state.
 * - Idempotency: a submissionId seen again with identical content returns the stored
 *   result with `replayed: true`. Reusing a submissionId with different content throws.
 */
import type { TasteScore } from "../cooking/domain.js";

export const CONTEST_AXES = ["taste", "visual", "novelty", "regionalIdentity", "costEfficiency"] as const;
export type ContestAxis = (typeof CONTEST_AXES)[number];
export type ContestTier = "champion" | "finalist" | "encouraged";

export interface ContestDefinition {
  id: string;
  rulesVersion: string;
  weights: Partial<Record<ContestAxis, number>>;
  tiers: { finalistMinScore: number; championMinScore: number };
}

export interface ContestSubmission {
  submissionId: string;
  contestId: string;
  /** Only `total` is read. The recipe is never re-evaluated. */
  tasteScore: Pick<TasteScore, "total">;
  /** Normalized 0..100 scores for the non-taste axes. */
  supplementalScores?: Partial<Record<Exclude<ContestAxis, "taste">, number>>;
}

export interface ContestResult {
  contestId: string;
  submissionId: string;
  rulesVersion: string;
  /** Weighted mean rounded to an integer in 0..100. */
  score: number;
  tier: ContestTier;
  /** Scores of axes with non-zero weight, after any missing axes were counted as 0. */
  axisScores: Partial<Record<ContestAxis, number>>;
  missingAxes: ContestAxis[];
  /** Always true: no tier blocks the story. */
  canProceed: true;
  /** Always true: the contest can be replayed. */
  retryable: true;
  replayed: boolean;
}

export interface RankedEntry {
  rank: number;
  submissionId: string;
  score: number;
}

const isScore = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value) && value >= 0 && value <= 100;

export function validateContestDefinition(definition: ContestDefinition): void {
  if (!definition.id) throw new Error("invalid_contest:id");
  if (!definition.rulesVersion) throw new Error("invalid_contest:rulesVersion");
  let weightSum = 0;
  for (const [axis, weight] of Object.entries(definition.weights)) {
    if (!(CONTEST_AXES as readonly string[]).includes(axis)) throw new Error(`invalid_contest:unknown_axis:${axis}`);
    if (typeof weight !== "number" || !Number.isFinite(weight) || weight < 0) {
      throw new Error(`invalid_contest:weight:${axis}`);
    }
    weightSum += weight;
  }
  if (!(weightSum > 0)) throw new Error("invalid_contest:weight_sum");
  const { finalistMinScore, championMinScore } = definition.tiers;
  if (!isScore(finalistMinScore) || !isScore(championMinScore) || finalistMinScore > championMinScore) {
    throw new Error("invalid_contest:tiers");
  }
}

function assertScore(name: string, value: unknown): asserts value is number {
  if (!isScore(value)) throw new Error(`invalid_score:${name}`);
}

/** Pure scoring. Same definition and submission always produce the same result (replayed: false). */
export function scoreContestEntry(definition: ContestDefinition, submission: ContestSubmission): ContestResult {
  validateContestDefinition(definition);
  if (submission.contestId !== definition.id) throw new Error("contest_mismatch");
  if (!submission.submissionId) throw new Error("invalid_submission:submissionId");
  assertScore("taste", submission.tasteScore.total);

  let weightSum = 0;
  let weightedSum = 0;
  const axisScores: Partial<Record<ContestAxis, number>> = {};
  const missingAxes: ContestAxis[] = [];
  for (const axis of CONTEST_AXES) {
    const weight = definition.weights[axis] ?? 0;
    weightSum += weight;
    if (weight === 0) continue;
    let value: number;
    if (axis === "taste") {
      value = submission.tasteScore.total;
    } else {
      const supplied = submission.supplementalScores?.[axis];
      if (supplied === undefined) {
        missingAxes.push(axis);
        value = 0;
      } else {
        assertScore(axis, supplied);
        value = supplied;
      }
    }
    axisScores[axis] = value;
    weightedSum += weight * value;
  }

  const score = Math.round(weightedSum / weightSum);
  const tier: ContestTier =
    score >= definition.tiers.championMinScore
      ? "champion"
      : score >= definition.tiers.finalistMinScore
        ? "finalist"
        : "encouraged";

  return {
    contestId: definition.id,
    submissionId: submission.submissionId,
    rulesVersion: definition.rulesVersion,
    score,
    tier,
    axisScores,
    missingAxes,
    canProceed: true,
    retryable: true,
    replayed: false,
  };
}

/** Competition ranking (1, 2, 2, 4). Ties are ordered by submissionId for determinism. */
export function rankContestEntries(results: readonly Pick<ContestResult, "submissionId" | "score">[]): RankedEntry[] {
  const sorted = [...results].sort((a, b) =>
    b.score !== a.score ? b.score - a.score : a.submissionId < b.submissionId ? -1 : a.submissionId > b.submissionId ? 1 : 0,
  );
  const ranked: RankedEntry[] = [];
  sorted.forEach((entry, index) => {
    const previous = ranked[index - 1];
    const rank = previous && previous.score === entry.score ? previous.rank : index + 1;
    ranked.push({ rank, submissionId: entry.submissionId, score: entry.score });
  });
  return ranked;
}

interface StoredSubmission {
  fingerprint: string;
  result: ContestResult;
}

const cloneResult = (result: ContestResult, replayed: boolean): ContestResult => ({
  ...result,
  axisScores: { ...result.axisScores },
  missingAxes: [...result.missingAxes],
  replayed,
});

/** Stateful wrapper that makes submissions idempotent per submissionId. */
export class ContestJudge {
  private readonly submissions = new Map<string, StoredSubmission>();
  private readonly definition: ContestDefinition;

  constructor(definition: ContestDefinition) {
    this.definition = structuredClone(definition);
    validateContestDefinition(this.definition);
  }

  submit(submission: ContestSubmission): ContestResult {
    const fingerprint = JSON.stringify({
      contestId: submission.contestId,
      total: submission.tasteScore.total,
      supplementalScores: CONTEST_AXES.filter((axis) => axis !== "taste").map((axis) => [
        axis,
        submission.supplementalScores?.[axis as Exclude<ContestAxis, "taste">] ?? null,
      ]),
    });
    const prior = this.submissions.get(submission.submissionId);
    if (prior) {
      if (prior.fingerprint !== fingerprint) throw new Error("submission_conflict");
      return cloneResult(prior.result, true);
    }
    const result = scoreContestEntry(this.definition, submission);
    this.submissions.set(submission.submissionId, { fingerprint, result: cloneResult(result, false) });
    return cloneResult(result, false);
  }
}
