import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { createPrototypeCatalog, evaluateRecipe } from "../dist/src/systems/cooking/prototype/index.js";

const root = fileURLToPath(new URL("..", import.meta.url));
const read = (relativePath) => JSON.parse(readFileSync(`${root}/${relativePath}`, "utf8"));

const defaultData = () => ({
  ingredients: read("data/ingredients/catalog.prototype.json"),
  techniques: read("data/techniques/catalog.prototype.json"),
  rules: read("data/balance/cooking-prototype-rules.json"),
  vessels: read("data/dishes/vessels.prototype.json"),
  components: read("data/dishes/components.prototype.json"),
  recipes: read("data/recipes/examples.prototype.json"),
  cases: read("data/tests/cooking-prototype-cases.json"),
  assets: read("data/assets/asset-manifest.json"),
  events: read("data/events/story-events.json"),
});

const isFinitePositive = (value) => typeof value === "number" && Number.isFinite(value) && value > 0;
const ids = (items = []) => new Set(items.map((item) => item.id));

export function validatePrototypeData(data = defaultData()) {
  const errors = [];
  const fail = (path, message) => errors.push(`${path}: ${message}`);
  const ingredientList = data.ingredients?.ingredients ?? [];
  const techniqueList = data.techniques?.techniques ?? [];
  const vesselList = data.vessels?.vessels ?? [];
  const recipeList = data.recipes?.recipes ?? [];
  const assetIds = ids(data.assets?.assets);
  const ingredientIds = ids(ingredientList);
  const techniqueIds = ids(techniqueList);
  const vesselIds = ids(vesselList);
  const eventIds = ids(data.events?.events);
  const brothIds = ids(data.components?.broths);
  const axes = data.rules?.axes ?? [];
  let catalogue;
  try {
    catalogue = createPrototypeCatalog(data.ingredients, data.techniques, data.vessels);
  } catch (error) {
    fail("catalogue", error instanceof Error ? error.message : String(error));
  }
  const checkRef = (value, set, path, kind) => {
    if (typeof value !== "string" || !set.has(value)) fail(path, `unknown ${kind} '${value}'`);
  };
  const checkAsset = (value, path) => {
    if (value !== null) checkRef(value, assetIds, path, "asset");
  };
  const checkQuantity = (value, path, max = Infinity) => {
    if (!isFinitePositive(value)) fail(path, "must be a finite positive number");
    else if (value > max) fail(path, `must be <= ${max}`);
  };

  for (const [i, ingredient] of ingredientList.entries()) {
    const path = `ingredients[${i}]`;
    checkAsset(ingredient.visualAssetId, `${path}.visualAssetId`);
    checkRef(ingredient.unlockEventId, eventIds, `${path}.unlockEventId`, "event");
    checkQuantity(ingredient.referenceQuantityGrams, `${path}.referenceQuantityGrams`);
    if (!Number.isFinite(ingredient.costCoinsPerReference) || ingredient.costCoinsPerReference < 0) fail(`${path}.costCoinsPerReference`, "must be a finite non-negative number");
    for (const axis of axes) if (!Number.isFinite(ingredient.baseFlavor?.[axis])) fail(`${path}.baseFlavor.${axis}`, "must be finite");
  }
  for (const [i, technique] of techniqueList.entries()) {
    const path = `techniques[${i}]`;
    if (technique.interactionMode !== "single_press") fail(`${path}.interactionMode`, "must be single_press for the current cooking prototype");
    checkRef(technique.unlockEventId, eventIds, `${path}.unlockEventId`, "event");
    checkAsset(technique.visualAssetId, `${path}.visualAssetId`);
    for (const id of technique.allowedIngredientIds ?? []) checkRef(id, ingredientIds, `${path}.allowedIngredientIds`, "ingredient");
  }
  for (const [i, vessel] of vesselList.entries()) checkAsset(vessel.visualAssetId, `vessels[${i}].visualAssetId`);
  for (const [i, broth] of (data.components?.broths ?? []).entries()) {
    checkRef(broth.sourceIngredientId, ingredientIds, `broths[${i}].sourceIngredientId`, "ingredient");
    checkRef(broth.techniqueId, techniqueIds, `broths[${i}].techniqueId`, "technique");
    checkAsset(broth.visualAssetId, `broths[${i}].visualAssetId`);
    checkQuantity(broth.volumeMl, `broths[${i}].volumeMl`);
  }
  for (const [i, variant] of (data.components?.preparedVariants ?? []).entries()) {
    checkRef(variant.ingredientId, ingredientIds, `preparedVariants[${i}].ingredientId`, "ingredient");
    if (variant.techniqueId !== null) checkRef(variant.techniqueId, techniqueIds, `preparedVariants[${i}].techniqueId`, "technique");
    checkAsset(variant.visualAssetId, `preparedVariants[${i}].visualAssetId`);
  }
  for (const [i, recipe] of recipeList.entries()) {
    const path = `recipes[${i}]`;
    if (recipe.slots?.length !== data.rules?.limits?.toppingSlots) fail(`${path}.slots`, `must contain exactly ${data.rules?.limits?.toppingSlots} entries`);
    checkRef(recipe.vesselId, vesselIds, `${path}.vesselId`, "vessel");
    const vessel = vesselList.find((entry) => entry.id === recipe.vesselId);
    if (vessel && (!Array.isArray(vessel.allowedStyles) || !vessel.allowedStyles.includes(recipe.style))) {
      fail(`${path}.style`, `is not allowed by vessel '${recipe.vesselId}'`);
    }
    checkRef(recipe.brothId, brothIds, `${path}.brothId`, "broth");
    checkRef(recipe.noodles?.ingredientId, ingredientIds, `${path}.noodles.ingredientId`, "ingredient");
    checkAsset(recipe.broth?.visualAssetId, `${path}.broth.visualAssetId`);
    checkAsset(recipe.noodles?.visualAssetId, `${path}.noodles.visualAssetId`);
    checkQuantity(recipe.broth?.volumeMl, `${path}.broth.volumeMl`);
    checkQuantity(recipe.noodles?.quantityGrams, `${path}.noodles.quantityGrams`);
    for (const [j, item] of (recipe.broth?.sourceItems ?? []).entries()) {
      checkRef(item.ingredientId, ingredientIds, `${path}.broth.sourceItems[${j}].ingredientId`, "ingredient");
      checkRef(item.techniqueId, techniqueIds, `${path}.broth.sourceItems[${j}].techniqueId`, "technique");
      checkQuantity(item.quantityGrams, `${path}.broth.sourceItems[${j}].quantityGrams`);
    }
    for (const [j, item] of (recipe.seasonings ?? []).entries()) {
      checkRef(item.ingredientId, ingredientIds, `${path}.seasonings[${j}].ingredientId`, "ingredient");
      checkRef(item.techniqueId, techniqueIds, `${path}.seasonings[${j}].techniqueId`, "technique");
      checkQuantity(item.quantityGrams, `${path}.seasonings[${j}].quantityGrams`, 5);
    }
    for (const [j, slot] of (recipe.slots ?? []).entries()) if (slot !== null) {
      const slotPath = `${path}.slots[${j}]`;
      if (slot.slotId !== j) fail(`${slotPath}.slotId`, `must equal array index ${j}`);
      checkRef(slot.ingredientId, ingredientIds, `${slotPath}.ingredientId`, "ingredient");
      checkQuantity(slot.quantityGrams, `${slotPath}.quantityGrams`);
      if (slot.techniqueId !== null) {
        checkRef(slot.techniqueId, techniqueIds, `${slotPath}.techniqueId`, "technique");
        const technique = techniqueList.find((entry) => entry.id === slot.techniqueId);
        if (technique && !technique.allowedIngredientIds.includes(slot.ingredientId)) fail(`${slotPath}.techniqueId`, `technique is not allowed for ${slot.ingredientId}`);
      }
      checkAsset(slot.visualAssetId, `${slotPath}.visualAssetId`);
    }
    for (const eventId of recipe.requiresCompleted ?? []) checkRef(eventId, eventIds, `${path}.requiresCompleted`, "event");
    if (!recipe.expectedPrototypeEvaluation) fail(`${path}.expectedPrototypeEvaluation`, "is required");
    else if (catalogue && data.rules) {
      try {
        const actual = evaluateRecipe(recipe, catalogue, data.rules);
        if (JSON.stringify(actual) !== JSON.stringify(recipe.expectedPrototypeEvaluation)) fail(`${path}.expectedPrototypeEvaluation`, "does not match the computed evaluation");
      } catch (error) {
        fail(`${path}.expectedPrototypeEvaluation`, `could not be computed: ${error instanceof Error ? error.message : String(error)}`);
      }
    }
  }
  for (const [i, testCase] of (data.cases?.testCases ?? []).entries()) if (testCase.recipeId && !recipeList.some((recipe) => recipe.id === testCase.recipeId)) fail(`testCases[${i}].recipeId`, "unknown recipe");
  if (errors.length) throw new Error(`Prototype data validation failed (${errors.length}):\n${errors.join("\n")}`);
  return { recipes: recipeList.length, ingredients: ingredientList.length, techniques: techniqueList.length };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  console.log(`Validated prototype data: ${JSON.stringify(validatePrototypeData())}`);
}
