import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// Imported (not required) so Vitest's dist/src -> src alias applies; see vitest.config.ts.
// @ts-expect-error the .mjs tool ships no type declarations
const { validatePrototypeData } = (await import("../../tools/validate-prototype-data.mjs")) as unknown as {
  validatePrototypeData: (data: any) => { recipes: number; ingredients: number; techniques: number };
};

const load = (path: string) => JSON.parse(readFileSync(new URL(path, import.meta.url), "utf8")) as any;
const fixture = () => ({
  ingredients: load("../../data/ingredients/catalog.prototype.json"),
  techniques: load("../../data/techniques/catalog.prototype.json"),
  rules: load("../../data/balance/cooking-prototype-rules.json"),
  vessels: load("../../data/dishes/vessels.prototype.json"),
  components: load("../../data/dishes/components.prototype.json"),
  recipes: load("../../data/recipes/examples.prototype.json"),
  cases: load("../../data/tests/cooking-prototype-cases.json"),
  assets: load("../../data/assets/asset-manifest.json"),
  events: load("../../data/events/story-events.json"),
});

describe("prototype data references", () => {
  it("accepts the current prototype catalogs and fixtures", () => {
    expect(validatePrototypeData(fixture())).toMatchObject({ recipes: 3, ingredients: 6, techniques: 3 });
  });

  it("rejects malformed references and a non-12-slot recipe", () => {
    const data = fixture();
    data.recipes.recipes[0].slots = data.recipes.recipes[0].slots.slice(0, 11);
    data.recipes.recipes[0].slots[0].ingredientId = "ingredient.missing";
    expect(() => validatePrototypeData(data)).toThrow(/slots.*12 entries/);
    expect(() => validatePrototypeData(data)).toThrow(/unknown ingredient 'ingredient\.missing'/);
  });

  it("rejects manual cooking input modes in the initial prototype", () => {
    const data = fixture();
    data.techniques.techniques[0].interactionMode = "manual_minigame";
    expect(() => validatePrototypeData(data)).toThrow(/interactionMode.*single_press/);
  });

  it("rejects stale expected evaluation values instead of accepting fixture drift", () => {
    const data = fixture();
    data.recipes.recipes[0].expectedPrototypeEvaluation.scores.taste += 1;
    expect(() => validatePrototypeData(data)).toThrow(/expectedPrototypeEvaluation.*does not match the computed evaluation/);
  });
});
