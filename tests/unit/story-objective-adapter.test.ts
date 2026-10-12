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
