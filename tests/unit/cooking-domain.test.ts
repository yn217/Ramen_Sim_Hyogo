import { addTopping, applyTechnique, emptyRecipe, evaluateRecipe, type Ingredient, type Technique, type Recipe } from "../../src/systems/cooking/domain.js";
import { confirmTasting } from "../../src/systems/cooking/tasting.js";

const ingredients: Record<string, Ingredient> = {
  onion: { id: "onion", price: 2, flavor: { umami: 2, salt: 0, aroma: 3, texture: 2 }, compatibleTechniques: ["roast"] },
  octopus: { id: "octopus", price: 5, flavor: { umami: 3, salt: 1, aroma: 2, texture: 4 }, compatibleTechniques: ["roast"] },
};
const techniques: Record<string, Technique> = { roast: { id: "roast", flavorDelta: { aroma: 2, texture: 1 } } };

it("keeps soup and toppings separate and rejects a 13th topping", () => {
  let recipe: Recipe = { ...emptyRecipe(), soup: "dashi", toppings: [...emptyRecipe().toppings] };
  recipe = addTopping(recipe, 0, "onion");
  expect(recipe.soup).toBe("dashi");
  expect(() => addTopping(recipe, 12, "octopus")).toThrow("topping_slot_out_of_range");
});

it("applies a technique before deterministic evaluation", () => {
  let recipe = addTopping(emptyRecipe(), 0, "onion");
  recipe = applyTechnique(recipe, 0, techniques.roast!, ingredients.onion!);
  expect(evaluateRecipe(recipe, ingredients, techniques)).toEqual({ total: 61, umami: 2, salt: 0, aroma: 5, texture: 3, diagnostics: ["improve_umami", "improve_salt"] });
});

it("does not consume twice when tasting is retried with the same transaction", () => {
  const recipe = addTopping(emptyRecipe(), 0, "onion");
  const first = confirmTasting(recipe, "tx-1", ingredients, techniques, new Map());
  const second = confirmTasting(recipe, "tx-1", ingredients, techniques, new Map([["tx-1", first]]));
  expect(first.consumed).toBe(true);
  expect(second.consumed).toBe(false);
  expect(second.score).toEqual(first.score);
});

it("clears a technique when a topping is replaced and rejects transaction reuse for another recipe", () => {
  let recipe = applyTechnique(addTopping(emptyRecipe(), 0, "onion"), 0, techniques.roast!, ingredients.onion!);
  recipe = addTopping(recipe, 0, "octopus");
  expect(recipe.appliedTechniques).toEqual({});
  const first = confirmTasting(recipe, "tx-2", ingredients, techniques, new Map());
  const other = addTopping(emptyRecipe(), 0, "onion");
  expect(() => confirmTasting(other, "tx-2", ingredients, techniques, new Map([["tx-2", first]]))).toThrow("transaction_recipe_mismatch");
});

it("rejects malformed recipes and unknown techniques", () => {
  expect(() => evaluateRecipe({ ...emptyRecipe(), toppings: Array(13).fill(null) }, ingredients, techniques)).toThrow("topping_slots_must_be_exactly_12");
  const recipe = { ...addTopping(emptyRecipe(), 0, "onion"), appliedTechniques: { 0: "unknown" } };
  expect(() => evaluateRecipe(recipe, ingredients, techniques)).toThrow("unknown_technique:unknown");
});

it("rejects invalid technique references instead of silently ignoring them", () => {
  const recipe = addTopping(emptyRecipe(), 0, "onion");
  expect(() => evaluateRecipe({ ...recipe, appliedTechniques: { "00": "roast" } } as Recipe, ingredients, techniques)).toThrow("technique_slot_invalid");
  expect(() => evaluateRecipe({ ...recipe, appliedTechniques: { 1: "roast" } }, ingredients, techniques)).toThrow("technique_without_topping:1");
  expect(() => evaluateRecipe({ ...recipe, appliedTechniques: { 0: "roast" } }, { ...ingredients, onion: { ...ingredients.onion!, id: "different" } }, techniques)).toThrow("ingredient_reference_mismatch:onion");
});

it("rejects a known technique that the actual ingredient cannot use", () => {
  const recipe = { ...addTopping(emptyRecipe(), 0, "onion"), appliedTechniques: { 0: "roast" } };
  const incompatibleTechniques = { roast: { id: "roast", flavorDelta: { aroma: 2 } } };
  const incompatibleIngredients = { onion: { ...ingredients.onion!, compatibleTechniques: [] } };
  expect(() => evaluateRecipe(recipe, incompatibleIngredients, incompatibleTechniques)).toThrow("technique_not_compatible:roast:onion");
});
