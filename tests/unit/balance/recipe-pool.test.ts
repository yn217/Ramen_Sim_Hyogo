import { describe, expect, it } from "vitest";
import ingredientsJson from "../../../data/ingredients/catalog.prototype.json" with { type: "json" };
import techniquesJson from "../../../data/techniques/catalog.prototype.json" with { type: "json" };
import rulesJson from "../../../data/balance/cooking-prototype-rules.json" with { type: "json" };
import { createPrototypeCatalog, type PrototypeRules } from "../../../src/systems/cooking/prototype/index.js";
import { generateRecipePool, MAX_RECIPE_POOL_SIZE } from "../../../src/systems/balance/recipe-pool.js";
import { mulberry32 } from "../../../src/systems/balance/determinism.js";

const catalogue = createPrototypeCatalog(ingredientsJson, techniquesJson);
const rules = rulesJson as unknown as PrototypeRules;
const generate = (count: number) => generateRecipePool(catalogue, rules, count, mulberry32(1), [1]);

describe("BALSIM01 recipe pool input contract", () => {
  it("returns exactly the requested number of recipes for a non-negative integer count", () => {
    expect(generate(0)).toEqual([]);
    expect(generate(2)).toHaveLength(2);
  });

  it.each([-1, 1.5, Number.NaN, Number.POSITIVE_INFINITY, Number.MAX_SAFE_INTEGER + 1])(
    "rejects invalid recipe count %s before generation",
    (count) => {
      expect(() => generate(count)).toThrow("invalid_pool_count");
    },
  );

  it("rejects a safe integer above the documented operational pool limit", () => {
    expect(() => generate(MAX_RECIPE_POOL_SIZE + 1)).toThrow("invalid_pool_count");
  });

  it.each([-0.01, 1, Number.NaN, Number.POSITIVE_INFINITY])(
    "rejects random source values outside [0, 1): %s",
    (value) => {
      expect(() => generateRecipePool(catalogue, rules, 1, () => value, [1])).toThrow("invalid_pool_random_value");
    },
  );
});
