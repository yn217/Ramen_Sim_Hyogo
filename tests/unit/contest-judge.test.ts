import { describe, expect, it } from "vitest";
import {
  ContestJudge,
  rankContestEntries,
  scoreContestEntry,
  validateContestDefinition,
  type ContestDefinition,
  type ContestSubmission,
} from "../../src/systems/economy/contest-judge.js";
import type { TasteScore } from "../../src/systems/cooking/domain.js";

const taste = (total: number, extra: Partial<TasteScore> = {}): TasteScore => ({
  total,
  umami: 0,
  salt: 0,
  aroma: 0,
  texture: 0,
  diagnostics: [],
  ...extra,
});

const contest: ContestDefinition = {
  id: "contest.test",
  rulesVersion: "contest-test-0.1.0",
  weights: { taste: 4, visual: 2, novelty: 1, regionalIdentity: 2, costEfficiency: 1 },
  tiers: { finalistMinScore: 60, championMinScore: 85 },
};

const submission = (id: string, total: number, supplementalScores?: ContestSubmission["supplementalScores"]): ContestSubmission => ({
  submissionId: id,
  contestId: "contest.test",
  tasteScore: taste(total),
  ...(supplementalScores ? { supplementalScores } : {}),
});

const full = { visual: 80, novelty: 60, regionalIdentity: 70, costEfficiency: 50 };

describe("scoreContestEntry", () => {
  it("computes the weighted mean of normalized axes deterministically", () => {
    // (4*80 + 2*80 + 1*60 + 2*70 + 1*50) / 10 = 73
    const first = scoreContestEntry(contest, submission("s1", 80, full));
    expect(scoreContestEntry(contest, submission("s1", 80, full))).toEqual(first);
    expect(first.score).toBe(73);
    expect(first.tier).toBe("finalist");
    expect(first.axisScores).toEqual({ taste: 80, visual: 80, novelty: 60, regionalIdentity: 70, costEfficiency: 50 });
    expect(first.missingAxes).toEqual([]);
    expect(first.replayed).toBe(false);
  });

  it("is invariant under uniform scaling of the weights", () => {
    const scaled: ContestDefinition = { ...contest, weights: { taste: 40, visual: 20, novelty: 10, regionalIdentity: 20, costEfficiency: 10 } };
    expect(scoreContestEntry(scaled, submission("s1", 80, full)).score).toBe(scoreContestEntry(contest, submission("s1", 80, full)).score);
  });

  it("does not re-evaluate or mutate the confirmed TasteScore", () => {
    const score = taste(80, { umami: 1, salt: 2, aroma: 3, texture: 999 });
    const snapshot = JSON.stringify(score);
    const withTaste = scoreContestEntry(contest, { ...submission("s1", 0, full), tasteScore: score });
    expect(JSON.stringify(score)).toBe(snapshot);
    // Raw flavor sums (including texture) must not change the contest result.
    const other = scoreContestEntry(contest, { ...submission("s1", 0, full), tasteScore: taste(80) });
    expect(withTaste).toEqual(other);
  });

  it("counts a missing weighted axis as 0 and reports it without throwing", () => {
    const result = scoreContestEntry(contest, submission("s1", 100, { visual: 100 }));
    expect(result.missingAxes).toEqual(["novelty", "regionalIdentity", "costEfficiency"]);
    expect(result.axisScores.novelty).toBe(0);
    // (4*100 + 2*100 + 0 + 0 + 0) / 10 = 60
    expect(result.score).toBe(60);
  });

  it("does not count zero-weight axes as missing", () => {
    const def: ContestDefinition = { ...contest, weights: { taste: 1 } };
    const result = scoreContestEntry(def, submission("s1", 70));
    expect(result.missingAxes).toEqual([]);
    expect(result.axisScores).toEqual({ taste: 70 });
    expect(result.score).toBe(70);
  });

  it("maps tiers with inclusive thresholds on the rounded score", () => {
    const tierFor = (total: number) => scoreContestEntry(contest, submission("t", total, full)).tier;
    const onlyTaste: ContestDefinition = { ...contest, weights: { taste: 1 } };
    const tierOnly = (total: number) => scoreContestEntry(onlyTaste, submission("t", total)).tier;
    expect(tierOnly(85)).toBe("champion");
    expect(tierOnly(84)).toBe("finalist");
    expect(tierOnly(60)).toBe("finalist");
    expect(tierOnly(59)).toBe("encouraged");
    expect(tierFor(0)).toBe("encouraged");
  });

  it("returns an encouraged result for a low score and never blocks progression", () => {
    const low = scoreContestEntry(contest, submission("low", 0, { visual: 0, novelty: 0, regionalIdentity: 0, costEfficiency: 0 }));
    expect(low.score).toBe(0);
    expect(low.tier).toBe("encouraged");
    expect(low.canProceed).toBe(true);
    expect(low.retryable).toBe(true);
  });

  it("rejects an entry for a different contest", () => {
    expect(() => scoreContestEntry(contest, { ...submission("s1", 80, full), contestId: "contest.other" })).toThrow("contest_mismatch");
  });

  it("rejects out-of-range or non-finite scores", () => {
    expect(() => scoreContestEntry(contest, submission("s1", 101, full))).toThrow("invalid_score:taste");
    expect(() => scoreContestEntry(contest, submission("s1", Number.NaN, full))).toThrow("invalid_score:taste");
    expect(() => scoreContestEntry(contest, submission("s1", 80, { visual: -1 }))).toThrow("invalid_score:visual");
  });
});

describe("validateContestDefinition", () => {
  it("rejects invalid weights and tier thresholds", () => {
    expect(() => validateContestDefinition({ ...contest, weights: {} })).toThrow("invalid_contest:weight_sum");
    expect(() => validateContestDefinition({ ...contest, weights: { taste: -1 } })).toThrow("invalid_contest:weight:taste");
    expect(() => validateContestDefinition({ ...contest, weights: { taste: 1, bogus: 1 } as never })).toThrow("invalid_contest:unknown_axis:bogus");
    expect(() => validateContestDefinition({ ...contest, tiers: { finalistMinScore: 90, championMinScore: 80 } })).toThrow("invalid_contest:tiers");
  });
});

describe("ContestJudge", () => {
  it("keeps validated contest rules stable when the caller later edits the definition", () => {
    const source = structuredClone(contest);
    const judge = new ContestJudge(source);
    const expected = judge.submit(submission("baseline", 80, full));

    source.rulesVersion = "mutated-after-validation";
    source.weights.taste = 1;
    source.weights.visual = 0;
    source.tiers.finalistMinScore = 95;
    source.tiers.championMinScore = 99;

    expect(judge.submit(submission("after-edit", 80, full))).toEqual({
      ...expected,
      submissionId: "after-edit",
    });
  });

  it("returns the stored result on a repeated identical submission without recounting", () => {
    const judge = new ContestJudge(contest);
    const first = judge.submit(submission("s1", 80, full));
    const second = judge.submit(submission("s1", 80, full));
    expect(first.replayed).toBe(false);
    expect(second.replayed).toBe(true);
    expect({ ...second, replayed: false }).toEqual(first);
  });

  it("rejects reusing a submissionId with different content", () => {
    const judge = new ContestJudge(contest);
    judge.submit(submission("s1", 80, full));
    expect(() => judge.submit(submission("s1", 81, full))).toThrow("submission_conflict");
  });

  it("does not store a submission that fails validation, so a corrected retry succeeds", () => {
    const judge = new ContestJudge(contest);
    expect(() => judge.submit(submission("s1", 200, full))).toThrow("invalid_score:taste");
    expect(judge.submit(submission("s1", 80, full)).replayed).toBe(false);
  });

  it("returned results are copies that cannot mutate the stored result", () => {
    const judge = new ContestJudge(contest);
    const first = judge.submit(submission("s1", 80, full));
    first.axisScores.taste = 0;
    first.missingAxes.push("visual");
    const again = judge.submit(submission("s1", 80, full));
    expect(again.axisScores.taste).toBe(80);
    expect(again.missingAxes).toEqual([]);
  });

  it("allows replays across different submissions with independent ids", () => {
    const judge = new ContestJudge(contest);
    const uniform = (v: number) => ({ visual: v, novelty: v, regionalIdentity: v, costEfficiency: v });
    expect(judge.submit(submission("a", 100, uniform(100))).tier).toBe("champion");
    expect(judge.submit(submission("b", 0, uniform(0))).tier).toBe("encouraged");
  });
});

describe("rankContestEntries", () => {
  it("uses competition ranking with deterministic tie ordering", () => {
    const ranked = rankContestEntries([
      { submissionId: "c", score: 70 },
      { submissionId: "a", score: 90 },
      { submissionId: "b", score: 70 },
      { submissionId: "d", score: 50 },
    ]);
    expect(ranked).toEqual([
      { rank: 1, submissionId: "a", score: 90 },
      { rank: 2, submissionId: "b", score: 70 },
      { rank: 2, submissionId: "c", score: 70 },
      { rank: 4, submissionId: "d", score: 50 },
    ]);
  });
});
