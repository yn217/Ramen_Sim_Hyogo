import type { Recipe, TasteScore } from "../domain.js";
import { diffRecipes } from "./recipe-diff.js";

export type RecipeHistoryEntry = Readonly<{
  id: string;
  recipeId: string;
  name: string;
  gameDay: number;
  revision: number;
  recipeFingerprint: string;
  recipe: Recipe;
  score?: TasteScore;
  diagnostics: readonly string[];
  /** Localization key explaining why the player changed a previous version. */
  improvementReason?: string;
  changes: readonly string[];
}>;

export type RecordRecipeRevisionInput = Readonly<{
  id?: string;
  recipeId: string;
  name: string;
  gameDay: number;
  recipe: Recipe;
  score?: TasteScore;
  improvementReason?: string;
  changes?: readonly string[];
}>;

const cloneRecipe = (recipe: Recipe): Recipe => ({
  ...recipe,
  toppings: [...recipe.toppings],
  appliedTechniques: { ...recipe.appliedTechniques },
});

const cloneScore = (score: TasteScore): TasteScore => ({ ...score, diagnostics: [...score.diagnostics] });

/** Stable enough for persistence and comparison: Recipe's field order is part of the domain contract. */
export const recipeFingerprint = (recipe: Recipe): string => JSON.stringify({
  soup: recipe.soup,
  noodles: recipe.noodles,
  tare: recipe.tare,
  oil: recipe.oil,
  vessel: recipe.vessel,
  toppings: [...recipe.toppings],
  appliedTechniques: Object.fromEntries(
    Object.entries(recipe.appliedTechniques).sort(([a], [b]) => Number(a) - Number(b)),
  ),
});

const copyEntry = (entry: RecipeHistoryEntry): RecipeHistoryEntry => {
  return {
    ...entry,
    recipe: cloneRecipe(entry.recipe),
    diagnostics: [...entry.diagnostics],
    changes: [...entry.changes],
    ...(entry.score ? { score: cloneScore(entry.score) } : {}),
  };
};

export class RecipeHistory {
  private readonly entries: readonly RecipeHistoryEntry[];

  constructor(entries: readonly RecipeHistoryEntry[] = []) {
    this.entries = entries.map(copyEntry);
  }

  record(input: RecordRecipeRevisionInput): RecipeHistory {
    const previous = this.entries.filter((entry) => entry.recipeId === input.recipeId).at(-1);
    const revision = (previous?.revision ?? 0) + 1;
    const entry: RecipeHistoryEntry = {
      id: input.id ?? `${input.recipeId}@${revision}`,
      recipeId: input.recipeId,
      name: input.name,
      gameDay: input.gameDay,
      revision,
      recipeFingerprint: recipeFingerprint(input.recipe),
      recipe: cloneRecipe(input.recipe),
      diagnostics: input.score ? [...input.score.diagnostics] : [],
      changes: [...(input.changes ?? (previous ? diffRecipes(previous.recipe, input.recipe) : []))],
      ...(input.score ? { score: cloneScore(input.score) } : {}),
      ...(input.improvementReason !== undefined ? { improvementReason: input.improvementReason } : {}),
    };
    return new RecipeHistory([...this.entries, entry]);
  }

  list(recipeId?: string): readonly RecipeHistoryEntry[] {
    return this.entries.filter((entry) => recipeId === undefined || entry.recipeId === recipeId).map(copyEntry);
  }

  get(recipeId: string, revision: number): RecipeHistoryEntry | undefined {
    const entry = this.entries.find((candidate) => candidate.recipeId === recipeId && candidate.revision === revision);
    return entry ? copyEntry(entry) : undefined;
  }

  compare(recipeId: string, beforeRevision: number, afterRevision: number): Readonly<{
    before: RecipeHistoryEntry;
    after: RecipeHistoryEntry;
    changes: readonly string[];
  }> {
    const before = this.get(recipeId, beforeRevision);
    const after = this.get(recipeId, afterRevision);
    if (!before || !after) throw new Error("recipe_revision_not_found");
    return { before, after, changes: diffRecipes(before.recipe, after.recipe) };
  }
}
