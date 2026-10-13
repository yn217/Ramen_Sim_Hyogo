import { describe, expect, it } from "vitest";
import { BOWL_REGISTRY, bowlOptions, vesselIdForSelection } from "../../src/ui/cooking/bowl-registry.js";

describe("bowl registry", () => {
  const options = bowlOptions([{ id: "vessel.indigo_bowl" }], "vessel.indigo_bowl");
  it("lists every registered bowl and supports only those with vessel geometry", () => {
    expect(options).toHaveLength(BOWL_REGISTRY.length);
    expect(options.filter((o) => o.supported).map((o) => o.entry.assetId)).toEqual(["BWL001"]);
    expect(options.find((o) => o.entry.assetId === "BWL001")!.current).toBe(true);
  });
  it("never yields a vessel id for an unsupported bowl, so the recipe cannot change", () => {
    for (const option of options.filter((o) => !o.supported)) expect(vesselIdForSelection(option)).toBeNull();
  });
  it("a mapped bowl whose vessel is not registered stays unsupported", () => {
    expect(bowlOptions([], "vessel.indigo_bowl").every((o) => !o.supported)).toBe(true);
  });
});
