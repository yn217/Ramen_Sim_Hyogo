export type Unit = "g" | "ml" | "piece";
export type Flavor = { sweet: number; salty: number; sour: number; bitter: number; umami: number; aroma: number; fat: number };
export type TechniqueStep = { kind: "multiply" | "add"; target: keyof Flavor; value: number };
export type Ingredient = { unit: Unit; baseFlavor: Flavor; costPerUnit: number; regionId: string; tags: string[]; imageId: string; status: "draft" };
export type Technique = { allowedTags: string[]; steps: TechniqueStep[]; status: "draft" };
export type BalanceCatalog = { rulesVersion: string; ingredients: Record<string, Ingredient>; techniques: Record<string, Technique>; limits: { toppingSlots: 12; scoreMin: 0; scoreMax: 100 } };

export type StoryIngredientSeed = { id: string; visualAssetId: string };
export type StoryTechniqueSeed = { id: string };
export type StoryUnlockSeeds = { ingredients: StoryIngredientSeed[]; techniques: StoryTechniqueSeed[] };

/** Checks catalog identity/asset coverage without treating narrative-only seeds as mechanics. */
export function validateStoryUnlockCoverage(catalog: BalanceCatalog, seeds: StoryUnlockSeeds): string[] {
  const issues: string[] = [];
  const seenIngredients = new Set<string>();
  for (const seed of seeds.ingredients) {
    if (seenIngredients.has(seed.id)) issues.push(`duplicate_story_ingredient:${seed.id}`);
    seenIngredients.add(seed.id);
    const item = catalog.ingredients[seed.id];
    if (!item) {
      issues.push(`missing_catalog_ingredient:${seed.id}`);
      continue;
    }
    if (item.imageId !== seed.visualAssetId) issues.push(`ingredient_asset_mismatch:${seed.id}`);
  }

  const seenTechniques = new Set<string>();
  for (const seed of seeds.techniques) {
    if (seenTechniques.has(seed.id)) issues.push(`duplicate_story_technique:${seed.id}`);
    seenTechniques.add(seed.id);
    if (!catalog.techniques[seed.id]) issues.push(`missing_catalog_technique:${seed.id}`);
  }
  return issues;
}

/** Ensures every implemented balance ingredient points at a registered asset ID. */
export function validateBalanceAssetReferences(catalog: BalanceCatalog, assetIds: ReadonlySet<string>): string[] {
  const issues: string[] = [];
  for (const [ingredientId, ingredient] of Object.entries(catalog.ingredients)) {
    if (!assetIds.has(ingredient.imageId)) issues.push(`missing_balance_asset:${ingredientId}:${ingredient.imageId}`);
  }
  return issues;
}

const flavorKeys: readonly (keyof Flavor)[] = ["sweet", "salty", "sour", "bitter", "umami", "aroma", "fat"];
const units: readonly Unit[] = ["g", "ml", "piece"];
const techniqueKinds: readonly TechniqueStep["kind"][] = ["add", "multiply"];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function isStringArray(value: unknown, allowEmpty: boolean): value is string[] {
  return Array.isArray(value) && (allowEmpty || value.length > 0) && value.every(isNonEmptyString);
}

function isFlavor(value: unknown): value is Flavor {
  if (!isRecord(value) || flavorKeys.some((key) => !Object.hasOwn(value, key))) return false;
  return flavorKeys.every((key) => {
    const amount = value[key];
    return typeof amount === "number" && Number.isFinite(amount) && amount >= 0 && amount <= 100;
  });
}

function assertCatalog(value: unknown): asserts value is BalanceCatalog {
  if (!isRecord(value)
    || !isNonEmptyString(value.rulesVersion)
    || !isRecord(value.ingredients)
    || !isRecord(value.techniques)
    || !isRecord(value.limits)) throw new Error("Invalid BAL01 catalog");

  if (value.limits.toppingSlots !== 12 || value.limits.scoreMin !== 0 || value.limits.scoreMax !== 100) {
    throw new Error("Invalid BAL01 limits");
  }

  for (const item of Object.values(value.ingredients)) {
    if (!isRecord(item)
      || !units.includes(item.unit as Unit)
      || !isFlavor(item.baseFlavor)
      || typeof item.costPerUnit !== "number"
      || !Number.isSafeInteger(item.costPerUnit)
      || item.costPerUnit < 0
      || !isNonEmptyString(item.regionId)
      || !isStringArray(item.tags, true)
      || !isNonEmptyString(item.imageId)
      || item.status !== "draft") throw new Error("Invalid BAL01 ingredient");
  }

  for (const technique of Object.values(value.techniques)) {
    if (!isRecord(technique)
      || !isStringArray(technique.allowedTags, false)
      || !Array.isArray(technique.steps)
      || technique.steps.length === 0
      || technique.status !== "draft") throw new Error("Invalid BAL01 technique");

    for (const step of technique.steps) {
      if (!isRecord(step)
        || !techniqueKinds.includes(step.kind as TechniqueStep["kind"])
        || !flavorKeys.includes(step.target as keyof Flavor)
        || typeof step.value !== "number"
        || !Number.isFinite(step.value)) throw new Error("Invalid BAL01 technique step");
    }
  }
}

export class BalanceLoader {
  constructor(private readonly source: BalanceCatalog) {}
  loadValidated(): BalanceCatalog { assertCatalog(this.source); return structuredClone(this.source); }
}
