import { describe, expect, it } from "vitest";
import { validateGameData, type GameDataBundle } from "../../src/core/data/index.js";

function bundle(overrides: Partial<GameDataBundle> = {}): GameDataBundle {
  return {
    contentVersion: "0.1.0",
    toppingSlots: 12,
    assetIds: ["ING001", "ING002"],
    ingredients: [
      { id: "ingredient.onion", imageId: "ING001", nameKey: "ingredient.onion.name" },
      { id: "ingredient.noodles", imageId: "ING002", nameKey: "ingredient.noodles.name" },
    ],
    techniques: [],
    recipes: [{ id: "recipe.basic", slots: ["ingredient.onion", null, "ingredient.noodles"] }],
    events: [],
    translations: {
      ja: { "ingredient.onion.name": "玉ねぎ", "ingredient.noodles.name": "麺" },
      en: { "ingredient.onion.name": "Onion", "ingredient.noodles.name": "Noodles" },
    },
    ...overrides,
  };
}

const codes = (issues: { code: string }[]): string[] => issues.map((issue) => issue.code).sort();

describe("validateGameData", () => {
  it("accepts a consistent bundle", () => {
    expect(validateGameData(bundle())).toEqual([]);
  });

  it("flags malformed and duplicate domain IDs", () => {
    const issues = validateGameData(
      bundle({
        ingredients: [
          { id: "bad id with spaces" },
          { id: "ingredient.onion", imageId: "ING001", nameKey: "ingredient.onion.name" },
          { id: "ingredient.onion", imageId: "ING001", nameKey: "ingredient.onion.name" },
        ],
        recipes: [],
      }),
    );
    expect(codes(issues)).toEqual(["duplicate_id", "invalid_id"]);
  });

  it("flags asset references that are not in the manifest", () => {
    const issues = validateGameData(
      bundle({ ingredients: [{ id: "ingredient.onion", imageId: "ING999", nameKey: "ingredient.onion.name" }], recipes: [] }),
    );
    expect(issues).toEqual([expect.objectContaining({ code: "orphan_reference", path: "ingredients[0].imageId" })]);
  });

  it("flags recipes that exceed the 12 topping slots", () => {
    const slots = Array.from({ length: 13 }, () => null);
    const issues = validateGameData(bundle({ recipes: [{ id: "recipe.full", slots }] }));
    expect(codes(issues)).toEqual(["slot_overflow"]);
  });

  it("accepts exactly 12 slots and rejects orphan ingredient references in slots", () => {
    expect(validateGameData(bundle({ recipes: [{ id: "recipe.twelve", slots: Array.from({ length: 12 }, () => null) }] }))).toEqual([]);
    const issues = validateGameData(bundle({ recipes: [{ id: "recipe.x", slots: ["ingredient.missing"] }] }));
    expect(codes(issues)).toEqual(["orphan_reference"]);
  });

  it("reports localization keys missing in either locale", () => {
    const issues = validateGameData(
      bundle({ translations: { ja: { "ingredient.onion.name": "玉ねぎ", "ingredient.noodles.name": "麺" }, en: { "ingredient.onion.name": "Onion" } } }),
    );
    expect(issues).toEqual([expect.objectContaining({ code: "missing_translation", path: "ingredients[1].nameKey" })]);
  });

  it("detects prerequisite cycles and orphan event references", () => {
    const issues = validateGameData(
      bundle({
        events: [
          { id: "EVT_A", requires: ["EVT_B"] },
          { id: "EVT_B", requires: ["EVT_A"] },
          { id: "EVT_C", requires: ["EVT_NONE"] },
        ],
      }),
    );
    expect(codes(issues)).toEqual(["event_cycle", "orphan_reference"]);
  });

  it("detects a self-referencing event as a cycle", () => {
    const issues = validateGameData(bundle({ events: [{ id: "EVT_SELF", requires: ["EVT_SELF"] }] }));
    expect(codes(issues)).toEqual(["event_cycle"]);
  });

  it("rejects an empty content version", () => {
    expect(codes(validateGameData(bundle({ contentVersion: " " })))).toEqual(["invalid_content_version"]);
  });
});
