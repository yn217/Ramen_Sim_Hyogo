import type { GameState } from "../../core/state/types.js";
import type { RecipeHistoryEntry } from "../cooking/history/recipe-history.js";

export type JournalKind = "recipe" | "ingredient" | "technique" | "region" | "tip";

export interface JournalDefinition {
  id: string;
  nameKey: string;
  bodyKey?: string;
  tags?: readonly string[];
}

export interface JournalEntry {
  id: string;
  kind: JournalKind;
  sourceId: string;
  discoveredAtGameDay?: number;
  unlocked: boolean;
  titleKey: string;
  bodyKey?: string;
  tags: string[];
}

export interface JournalFilter {
  kind?: JournalKind;
  query?: string;
}

/** Read-only notebook projection. Unlock state is sourced from persisted story progress. */
export class JournalService {
  private readonly ingredients: readonly JournalDefinition[];
  private readonly techniques: readonly JournalDefinition[];
  private readonly regions: readonly JournalDefinition[];

  constructor(definitions: { ingredients: readonly JournalDefinition[]; techniques: readonly JournalDefinition[]; regions?: readonly JournalDefinition[] }) {
    this.ingredients = validateDefinitions(definitions.ingredients);
    this.techniques = validateDefinitions(definitions.techniques);
    this.regions = validateDefinitions(definitions.regions ?? []);
  }

  list(state: GameState, filter: JournalFilter = {}): JournalEntry[] {
    const unlockedIngredients = new Set(state.storyProgress?.unlockedIngredientIds ?? []);
    const unlockedTechniques = new Set(state.storyProgress?.unlockedTechniqueIds ?? []);
    const visitedRegions = state.storyProgress?.visitedRegions ?? {};
    const entries: JournalEntry[] = [
      ...this.ingredients.map((definition) => knowledgeEntry("ingredient", definition, unlockedIngredients.has(definition.id), state.storyProgress?.ingredientUnlockGameDays?.[definition.id])),
      ...this.techniques.map((definition) => knowledgeEntry("technique", definition, unlockedTechniques.has(definition.id), state.storyProgress?.techniqueUnlockGameDays?.[definition.id])),
      ...this.regions.map((definition) => knowledgeEntry("region", definition, Boolean(visitedRegions[definition.id]), visitedRegions[definition.id]?.firstVisitedGameDay)),
      ...(state.recipeHistory ?? []).flatMap((entry) => recipeEntries(entry)),
    ];

    const query = filter.query?.trim().toLocaleLowerCase();
    return entries.filter((entry) => {
      if (filter.kind && entry.kind !== filter.kind) return false;
      if (!query) return true;
      // Do not let search results disclose undiscovered IDs, names, descriptions, or tags.
      if (!entry.unlocked) return false;
      return [entry.sourceId, entry.titleKey, entry.bodyKey ?? "", ...entry.tags]
        .some((value) => value.toLocaleLowerCase().includes(query));
    }).map((entry) => ({ ...entry, tags: [...entry.tags] }));
  }
}

function validateDefinitions(definitions: readonly JournalDefinition[]): JournalDefinition[] {
  const ids = new Set<string>();
  return definitions.map((definition) => {
    if (!definition.id || !definition.nameKey || ids.has(definition.id)) throw new Error("invalid_journal_definition");
    ids.add(definition.id);
    return { ...definition, tags: [...(definition.tags ?? [])] };
  });
}

function knowledgeEntry(kind: "ingredient" | "technique" | "region", definition: JournalDefinition, unlocked: boolean, discoveredAtGameDay?: number): JournalEntry {
  return {
    id: `${kind}:${definition.id}`,
    kind,
    sourceId: definition.id,
    ...(unlocked && discoveredAtGameDay !== undefined ? { discoveredAtGameDay } : {}),
    unlocked,
    titleKey: unlocked ? definition.nameKey : "journal.undiscovered",
    ...((unlocked && definition.bodyKey) ? { bodyKey: definition.bodyKey } : {}),
    tags: unlocked ? [...(definition.tags ?? [])] : [],
  };
}

function recipeEntries(history: RecipeHistoryEntry): JournalEntry[] {
  const recipe: JournalEntry = {
    id: `recipe:${history.id}`,
    kind: "recipe",
    sourceId: history.recipeId,
    discoveredAtGameDay: history.gameDay,
    unlocked: true,
    titleKey: history.name,
    tags: [`revision:${history.revision}`, ...(history.score ? [`score:${history.score.total}`] : []), ...history.changes],
  };
  const tips = history.diagnostics.map((diagnostic): JournalEntry => ({
    id: `tip:${history.id}:${diagnostic}`,
    kind: "tip",
    sourceId: history.recipeId,
    discoveredAtGameDay: history.gameDay,
    unlocked: true,
    titleKey: "journal.tip.title",
    bodyKey: `journal.diagnostic.${diagnostic}`,
    tags: [diagnostic, `recipe-revision:${history.revision}`],
  }));
  return [recipe, ...tips];
}
