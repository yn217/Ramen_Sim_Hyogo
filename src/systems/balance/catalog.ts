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

function assertCatalog(value: unknown): asserts value is BalanceCatalog {
  const catalog = value as BalanceCatalog;
  if (!catalog || catalog.limits?.toppingSlots !== 12) throw new Error("Invalid BAL01 limits");
  for (const item of Object.values(catalog.ingredients ?? {})) {
    if (item.costPerUnit < 0 || !Number.isFinite(item.costPerUnit) || !item.imageId || item.status !== "draft") throw new Error("Invalid BAL01 ingredient");
    for (const n of Object.values(item.baseFlavor)) if (!Number.isFinite(n) || n < 0 || n > 100) throw new Error("Invalid BAL01 flavor");
  }
  for (const technique of Object.values(catalog.techniques ?? {})) for (const step of technique.steps) if (!["add", "multiply"].includes(step.kind) || !Number.isFinite(step.value)) throw new Error("Invalid BAL01 technique step");
}

export class BalanceLoader {
  constructor(private readonly source: BalanceCatalog) {}
  loadValidated(): BalanceCatalog { assertCatalog(this.source); return structuredClone(this.source); }
}
