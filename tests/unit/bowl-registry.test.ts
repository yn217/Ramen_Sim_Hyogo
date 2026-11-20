import { existsSync, statSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { BOWL_REGISTRY, bowlOptions, vesselIdForSelection } from "../../src/ui/cooking/bowl-registry.js";
import { prototypeVessels } from "../../src/ui/cooking/prototype-data.js";

describe("bowl registry", () => {
  const options = bowlOptions([{ id: "vessel.indigo_bowl" }], "vessel.indigo_bowl");
  it("covers each catalogued bowl exactly once so the selection panel cannot silently omit one", () => {
    const assetIds = BOWL_REGISTRY.map((entry) => entry.assetId);
    expect([...assetIds].sort()).toEqual(["BWL001", "BWL002", "BWL003", "BWL004", "BWL005", "BWL006", "BWL007", "BWL008", "BWL009", "BWL010"]);
    expect(new Set(assetIds).size).toBe(assetIds.length);
    expect(BOWL_REGISTRY.every((entry) => entry.nameKey.length > 0 && entry.preview.length > 0)).toBe(true);
  });
  it("has a real preview image for every listed bowl", () => {
    for (const entry of BOWL_REGISTRY) {
      const previewPath = resolve("assets/food/bowls", entry.assetId.toLowerCase(), entry.preview);
      expect(existsSync(previewPath), `${entry.assetId} preview is missing: ${previewPath}`).toBe(true);
      expect(statSync(previewPath).size, `${entry.assetId} preview is empty`).toBeGreaterThan(0);
    }
  });
  it("lists every registered bowl and supports only those with vessel geometry", () => {
    expect(options).toHaveLength(BOWL_REGISTRY.length);
    expect(options.filter((o) => o.supported).map((o) => o.entry.assetId)).toEqual(["BWL001"]);
    expect(options.find((o) => o.entry.assetId === "BWL001")!.current).toBe(true);
  });
  it("enables the divided platter only when its multi-surface vessel is registered", () => {
    const withPlatter = bowlOptions(
      [{ id: "vessel.indigo_bowl" }, { id: "vessel.divided_platter" }],
      "vessel.divided_platter",
    );
    const platter = withPlatter.find((option) => option.entry.assetId === "BWL006");

    expect(platter).toMatchObject({ supported: true, current: true });
    expect(vesselIdForSelection(platter!)).toBe("vessel.divided_platter");
  });
  it("exposes only vessels with registered Pixi geometry and uses an oblique picker preview when available", () => {
    const actualOptions = bowlOptions(prototypeVessels, "vessel.indigo_bowl");

    expect(actualOptions.filter((option) => option.supported).map((option) => option.entry.assetId)).toEqual([
      "BWL001", "BWL002", "BWL003", "BWL004", "BWL005", "BWL006", "BWL008", "BWL009", "BWL010",
    ]);
    expect(actualOptions.filter((option) => !option.supported).map((option) => option.entry.assetId)).toEqual(["BWL007"]);
    for (const assetId of ["BWL002", "BWL003", "BWL004", "BWL005", "BWL008"]) {
      expect(BOWL_REGISTRY.find((entry) => entry.assetId === assetId)!.preview).toMatch(/oblique/);
    }
  });
  it("keeps the tsukemen set selectable only from a recipe already using its tsukemen-only vessel", () => {
    const options = bowlOptions(prototypeVessels, "vessel.tsukemen_set");
    const tsukemen = options.find((option) => option.entry.assetId === "BWL007")!;

    expect(tsukemen).toMatchObject({ supported: true, current: true });
    expect(vesselIdForSelection(tsukemen)).toBe("vessel.tsukemen_set");
    expect(options.filter((option) => option.supported).map((option) => option.entry.assetId)).toEqual(["BWL007"]);
  });
  it("never yields a vessel id for an unsupported bowl, so the recipe cannot change", () => {
    for (const option of options.filter((o) => !o.supported)) expect(vesselIdForSelection(option)).toBeNull();
  });
  it("a mapped bowl whose vessel is not registered stays unsupported", () => {
    expect(bowlOptions([], "vessel.indigo_bowl").every((o) => !o.supported)).toBe(true);
  });
});
