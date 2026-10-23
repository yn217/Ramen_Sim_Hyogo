import { describe, expect, it } from "vitest";
import { createSeasoningDoseMaster, exactSeasoningCount, resolveSeasoningDose, seasoningQuantityForCount, type SeasoningDoseMasterSource } from "../../src/systems/cooking/seasoning-dose.js";
import { prototypeCatalog } from "../../src/ui/cooking/prototype-data.js";
import doseSource from "../../data/ingredients/seasoning-doses.prototype.json" with { type: "json" };

const master = createSeasoningDoseMaster(doseSource as SeasoningDoseMasterSource, prototypeCatalog.ingredients);
const salt = master.entries[0]!;

describe("seasoning dose master", () => {
  it("loads a versioned dose only for a registered seasoning and matching cooking rules", () => {
    expect(master.masterVersion).toBe("seasoning-dose-0.1.0");
    expect(resolveSeasoningDose(master, "cooking-prototype-0.2.0", "ingredient.salt")).toEqual(salt);
    expect(resolveSeasoningDose(master, "future-rules", "ingredient.salt")).toBeUndefined();
    expect(resolveSeasoningDose(master, "cooking-prototype-0.2.0", "ingredient.pepper")).toBeUndefined();
  });

  it("rejects unregistered ingredients, wrong categories, duplicates, and invalid dose values", () => {
    const source = doseSource as SeasoningDoseMasterSource;
    expect(() => createSeasoningDoseMaster({ ...source, entries: [{ ...salt, ingredientId: "ingredient.pepper" }] }, prototypeCatalog.ingredients)).toThrow("unknown_seasoning_dose_ingredient");
    expect(() => createSeasoningDoseMaster({ ...source, entries: [{ ...salt, ingredientId: "ingredient.noodles" }] }, prototypeCatalog.ingredients)).toThrow("unknown_seasoning_dose_ingredient");
    expect(() => createSeasoningDoseMaster({ ...source, entries: [salt, salt] }, prototypeCatalog.ingredients)).toThrow("duplicate_seasoning_dose_ingredient");
    expect(() => createSeasoningDoseMaster({ ...source, entries: [{ ...salt, doseGramsPerUse: 0 }] }, prototypeCatalog.ingredients)).toThrow("invalid_seasoning_dose_entry");
  });

  it("maps only exact gram quantities to counts and preserves legacy fractions", () => {
    expect(exactSeasoningCount(0, salt)).toBe(0);
    expect(exactSeasoningCount(1, salt)).toBe(1);
    expect(exactSeasoningCount(2, salt)).toBe(2);
    expect(exactSeasoningCount(3, salt)).toBe(3);
    expect(exactSeasoningCount(0.9, salt)).toBeNull();
    expect(exactSeasoningCount(4, salt)).toBeNull();
    expect(seasoningQuantityForCount(salt, 3)).toBe(3);
    expect(seasoningQuantityForCount(salt, 4)).toBeNull();
  });
});
