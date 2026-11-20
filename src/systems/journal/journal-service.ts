import type { GameState } from "../../core/state/types.js";
import type { GameCommand } from "../../core/state/commands.js";
import type { RecipeHistoryEntry } from "../cooking/history/recipe-history.js";
import { diffRecipes } from "../cooking/history/recipe-diff.js";
import type { TasteScore } from "../cooking/domain.js";

export type JournalKind = "recipe" | "ingredient" | "technique" | "region" | "tip";

export interface JournalDefinition {
  id: string;
  nameKey: string;
  bodyKey?: string;
  tags?: readonly string[];
  relatedRegionId?: string;
}

export interface JournalLink {
  kind: "recipe" | "region" | "shop";
  targetId: string;
  labelKey: string;
  offerId?: string;
}

export interface JournalUnlockEvent {
  id: string;
  regionId: string;
  rewards: readonly { kind: string; id?: string }[];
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
  relatedLinks: JournalLink[];
}

export interface JournalRecipeComparison {
  beforeRevision: number;
  afterRevision: number;
  changes: string[];
  /** Older saved history may not carry evaluator provenance, so absence is not assumed to mean a match. */
  rulesVersionStatus: "same" | "different" | "unknown";
  beforeScore?: TasteScore;
  afterScore?: TasteScore;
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
  private readonly ingredientRegions: ReadonlyMap<string, readonly string[]>;
  private readonly techniqueRegions: ReadonlyMap<string, readonly string[]>;
  private readonly regionResourceIds: ReadonlyMap<string, readonly string[]>;

  constructor(
    definitions: { ingredients: readonly JournalDefinition[]; techniques: readonly JournalDefinition[]; regions?: readonly JournalDefinition[] },
    unlockEvents: readonly JournalUnlockEvent[] = [],
  ) {
    this.ingredients = validateDefinitions(definitions.ingredients);
    this.techniques = validateDefinitions(definitions.techniques);
    this.regions = validateDefinitions(definitions.regions ?? []);
    const regionIds = new Set(this.regions.map((region) => region.id));
    if ([...this.ingredients, ...this.techniques].some((definition) => definition.relatedRegionId && !regionIds.has(definition.relatedRegionId))) throw new Error("invalid_journal_definition");
    const origins = indexUnlockOrigins(unlockEvents, regionIds);
    this.ingredientRegions = origins.ingredientRegions;
    this.techniqueRegions = origins.techniqueRegions;
    this.regionResourceIds = origins.regionResourceIds;
  }

  list(state: GameState, filter: JournalFilter = {}): JournalEntry[] {
    const unlockedIngredients = new Set(state.storyProgress?.unlockedIngredientIds ?? []);
    const unlockedTechniques = new Set(state.storyProgress?.unlockedTechniqueIds ?? []);
    const visitedRegions = state.storyProgress?.visitedRegions ?? {};
    const recipeHistory = state.recipeHistory ?? [];
    const regionIds = new Set(this.regions.map((region) => region.id));
    const entries: JournalEntry[] = [
      ...this.ingredients.map((definition, index) => knowledgeEntry("ingredient", definition, unlockedIngredients.has(definition.id), state.storyProgress?.ingredientUnlockGameDays?.[definition.id], regionIds, recipeHistory.filter((entry) => recipeUsesIngredient(entry, definition.id)), this.ingredientRegions.get(definition.id) ?? [], Object.values(state.catalog.offers).filter((offer) => offer.ingredientId === definition.id), index)),
      ...this.techniques.map((definition, index) => knowledgeEntry("technique", definition, unlockedTechniques.has(definition.id), state.storyProgress?.techniqueUnlockGameDays?.[definition.id], regionIds, recipeHistory.filter((entry) => Object.values(entry.recipe.appliedTechniques).includes(definition.id)), this.techniqueRegions.get(definition.id) ?? [], [], index)),
      ...this.regions.map((definition, index) => knowledgeEntry("region", definition, Boolean(visitedRegions[definition.id]), visitedRegions[definition.id]?.firstVisitedGameDay, regionIds, recipeHistory.filter((entry) => (this.regionResourceIds.get(definition.id) ?? []).some((id) => recipeUsesIngredient(entry, id) || Object.values(entry.recipe.appliedTechniques).includes(id))), [], [], index)),
      ...recipeHistory.flatMap((entry) => recipeEntries(entry)),
    ];

    const query = filter.query?.trim().toLocaleLowerCase();
    return entries.filter((entry) => {
      if (filter.kind && entry.kind !== filter.kind) return false;
      if (!query) return true;
      // Do not let search results disclose undiscovered IDs, names, descriptions, or tags.
      if (!entry.unlocked) return false;
      return [entry.sourceId, entry.titleKey, entry.bodyKey ?? "", ...entry.tags]
        .some((value) => value.toLocaleLowerCase().includes(query));
    }).map((entry) => ({ ...entry, tags: [...entry.tags], relatedLinks: entry.relatedLinks.map((link) => ({ ...link })) }));
  }

  /** Compare the two selected immutable history snapshots, not the later snapshot's previous-change note. */
  compare(state: GameState, recipeId: string, revisionA: number, revisionB: number): JournalRecipeComparison {
    if (typeof recipeId !== "string" || !recipeId.trim()) throw new Error("invalid_recipe_id");
    if (![revisionA, revisionB].every((revision) => Number.isSafeInteger(revision) && revision >= 1)) throw new Error("invalid_recipe_revision");
    const history = state.recipeHistory ?? [];
    const before = history.find((entry) => entry.recipeId === recipeId && entry.revision === revisionA);
    const after = history.find((entry) => entry.recipeId === recipeId && entry.revision === revisionB);
    if (!before || !after) throw new Error("recipe_revision_not_found");
    const beforeRulesVersion = historyRulesVersion(before);
    const afterRulesVersion = historyRulesVersion(after);
    return {
      beforeRevision: revisionA,
      afterRevision: revisionB,
      changes: diffRecipes(before.recipe, after.recipe),
      rulesVersionStatus: beforeRulesVersion === undefined || afterRulesVersion === undefined
        ? "unknown"
        : beforeRulesVersion === afterRulesVersion ? "same" : "different",
      ...(before.score ? { beforeScore: cloneScore(before.score) } : {}),
      ...(after.score ? { afterScore: cloneScore(after.score) } : {}),
    };
  }

  /** Build the idempotent application command used to resume a saved tasting revision as a new draft. */
  retryRecipe(transactionId: string, recipeId: string, revision: number): GameCommand {
    if (typeof transactionId !== "string" || transactionId.length === 0 || transactionId.trim() !== transactionId) throw new Error("invalid_transaction_id");
    if (!recipeId || recipeId.trim() !== recipeId) throw new Error("invalid_recipe_id");
    if (!Number.isSafeInteger(revision) || revision < 1) throw new Error("invalid_recipe_revision");
    return { type: "RETRY_RECIPE", transactionId, recipeId, revision };
  }
}

function historyRulesVersion(entry: RecipeHistoryEntry): string | undefined {
  const value = (entry as RecipeHistoryEntry & { rulesVersion?: unknown }).rulesVersion;
  return typeof value === "string" && value.trim().length > 0 ? value : undefined;
}

function cloneScore(score: TasteScore): TasteScore {
  return { ...score, diagnostics: [...score.diagnostics] };
}

function validateDefinitions(definitions: readonly JournalDefinition[]): JournalDefinition[] {
  const ids = new Set<string>();
  return definitions.map((definition) => {
    if (!definition.id || !definition.nameKey || ids.has(definition.id) || (definition.relatedRegionId !== undefined && !definition.relatedRegionId)) throw new Error("invalid_journal_definition");
    ids.add(definition.id);
    return { ...definition, tags: [...(definition.tags ?? [])] };
  });
}

function knowledgeEntry(
  kind: "ingredient" | "technique" | "region",
  definition: JournalDefinition,
  unlocked: boolean,
  discoveredAtGameDay: number | undefined,
  regionIds: ReadonlySet<string>,
  matchingRecipes: readonly RecipeHistoryEntry[],
  relatedRegionIds: readonly string[],
  matchingOffers: readonly { id: string; vendorId?: string }[],
  lockedOrdinal: number,
): JournalEntry {
  const relatedLinks = unlocked ? linksForKnowledge(definition, regionIds, matchingRecipes, relatedRegionIds, matchingOffers) : [];
  return {
    // Locked catalog identifiers must not leak through devtools, search results, or UI keys.
    id: unlocked ? `${kind}:${definition.id}` : `${kind}:undiscovered:${lockedOrdinal}`,
    kind,
    sourceId: unlocked ? definition.id : `undiscovered:${lockedOrdinal}`,
    ...(unlocked && discoveredAtGameDay !== undefined ? { discoveredAtGameDay } : {}),
    unlocked,
    titleKey: unlocked ? definition.nameKey : "journal.undiscovered",
    ...((unlocked && definition.bodyKey) ? { bodyKey: definition.bodyKey } : {}),
    tags: unlocked ? [...(definition.tags ?? [])] : [],
    relatedLinks,
  };
}

function linksForKnowledge(
  definition: JournalDefinition,
  regionIds: ReadonlySet<string>,
  matchingRecipes: readonly RecipeHistoryEntry[],
  relatedRegionIds: readonly string[],
  matchingOffers: readonly { id: string; vendorId?: string }[],
): JournalLink[] {
  const links: JournalLink[] = [];
  for (const regionId of [...relatedRegionIds, ...(definition.relatedRegionId ? [definition.relatedRegionId] : [])]) {
    if (regionIds.has(regionId)) links.push({ kind: "region", targetId: regionId, labelKey: "journal.link.region" });
  }
  for (const offer of matchingOffers) links.push({ kind: "shop", targetId: offer.vendorId ?? offer.id, offerId: offer.id, labelKey: "journal.link.shop" });
  for (const entry of matchingRecipes) links.push({ kind: "recipe", targetId: entry.id, labelKey: "journal.link.recipe" });
  return uniqueLinks(links);
}

function indexUnlockOrigins(events: readonly JournalUnlockEvent[], regionIds: ReadonlySet<string>) {
  const ingredientRegions = new Map<string, string[]>();
  const techniqueRegions = new Map<string, string[]>();
  const regionResourceIds = new Map<string, string[]>();
  for (const event of events) {
    if (!event.id || !regionIds.has(event.regionId)) throw new Error("invalid_journal_unlock_event");
    for (const reward of event.rewards) {
      if ((reward.kind === "unlockIngredient" || reward.kind === "unlockTechnique") && !reward.id) throw new Error("invalid_journal_unlock_event");
      const forward = reward.kind === "unlockIngredient" ? ingredientRegions : reward.kind === "unlockTechnique" ? techniqueRegions : undefined;
      const reverse = (reward.kind === "unlockIngredient" || reward.kind === "unlockTechnique") ? regionResourceIds : undefined;
      if (reward.id && forward && reverse) {
        appendUnique(forward, reward.id, event.regionId);
        appendUnique(reverse, event.regionId, reward.id);
      }
    }
  }
  return { ingredientRegions, techniqueRegions, regionResourceIds };
}

function appendUnique(map: Map<string, string[]>, key: string, value: string): void {
  const values = map.get(key) ?? [];
  if (!values.includes(value)) map.set(key, [...values, value]);
}

function recipeUsesIngredient(entry: RecipeHistoryEntry, ingredientId: string): boolean {
  return [entry.recipe.soup, entry.recipe.noodles, entry.recipe.tare, entry.recipe.oil, ...entry.recipe.toppings].includes(ingredientId);
}

function uniqueLinks(links: JournalLink[]): JournalLink[] {
  const seen = new Set<string>();
  return links.filter((link) => {
    const key = `${link.kind}:${link.targetId}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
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
    relatedLinks: [],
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
    relatedLinks: [{ kind: "recipe", targetId: history.id, labelKey: "journal.link.recipe" }],
  }));
  return [recipe, ...tips];
}
