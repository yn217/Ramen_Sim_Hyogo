import { describe, expect, it } from "vitest";
import { recordContestResult, recordTechniqueUse } from "../../src/ui/screens/story-objective-adapter.js";

const empty = () => ({ completedRecipeExperiments: [] as string[], completedContestEntries: [] as string[] });

describe("story objective adapter", () => {
  it("counts a contest entry for any tier, once", () => {
    const a = recordContestResult(empty(), { contestId: "contest.five_land" });
    expect(a.completedContestEntries).toEqual(["contest.five_land"]);
    expect(recordContestResult(a, { contestId: "contest.five_land" })).toBe(a);
  });
  it("counts a technique use as the recipe experiment and keeps contests separate", () => {
    const a = recordTechniqueUse(empty(), "tech.roast_onion");
    expect(a.completedRecipeExperiments).toEqual(["tech.roast_onion"]);
    expect(a.completedContestEntries).toEqual([]);
  });
});

import { reconcileStoryMoney } from "../../src/ui/screens/story-objective-adapter.js";
describe("reconcileStoryMoney", () => {
  it("pays only the unpaid difference and is stable when repeated", () => {
    const first = reconcileStoryMoney(300, 0);
    expect(first).toEqual({ credit: 300, credited: 300 });
    expect(reconcileStoryMoney(300, first.credited)).toEqual({ credit: 0, credited: 300 });
    expect(reconcileStoryMoney(500, 300)).toEqual({ credit: 200, credited: 500 });
  });
  it("never takes money away if the story total is lower", () => {
    expect(reconcileStoryMoney(100, 300)).toEqual({ credit: 0, credited: 300 });
  });
});
