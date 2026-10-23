import { PrototypeCookingSession } from "../../core/application/prototype-cooking-session.js";
import type { EvaluationResult, PrototypeCatalogue, PrototypeRecipe, PrototypeRules } from "../../systems/cooking/prototype/index.js";
import type { PrototypeCookingSnapshot } from "../../systems/cooking/prototype/session-state.js";
import { MemoryPrototypeCookingSavePort } from "../../systems/save/prototype-cooking-save.js";
import { previewPrototypeTasting } from "../../systems/ingredients/prototype-inventory.js";
import { ContestJudge, type ContestDefinition, type ContestResult } from "../../systems/economy/contest-judge.js";
import { missingPacks, packsRequired, type PackCount } from "./story-pack-inventory.js";
import { recordContestResult, recordTechniqueUse } from "./story-objective-adapter.js";
import type { StoryObjectiveFacts } from "./story-map-session.js";

/**
 * Story-mode cooking. Cooking maths, plating and scoring are the shared PrototypeCookingSession; this wrapper adds:
 *  - NO save of its own: the kitchen state, the stock it consumes and the transaction id are committed by the story
 *    GameSession in a single SavePort write (`StoryKitchenHost.commitKitchen`), so a dish and its consumption can never
 *    be saved separately. Free cooking uses a different slot and never touches this;
 *  - unlocks taken from the story's completed events (the session itself rejects anything not unlocked);
 *  - finite stock: a tasting needs `packsRequired(recipe)` packs (see story-pack-inventory.ts), otherwise it is refused;
 *  - atomic edits: every change is applied to a trial copy, committed through the host, and adopted only on success;
 *  - objective facts DERIVED from the committed tasting history (no second store):
 *      recipe_experiment  <- a technique present in a recipe that was actually tasted (confirmTasting)
 *      contest_entry      <- a tasting whose transaction id is `contest:<contestId>:<submissionId>`
 *    Opening the screen, editing a draft or previewing a tasting never creates a fact. An entry (the dish was served) is a
 *    different thing from its score; `contestResult` computes the score from the stored entry and never creates an entry.
 */
export const STORY_KITCHEN_UNLOCK_EVENT = "PRO002";
const CONTEST_PREFIX = "contest:";

/** The story GameSession (via GameSessionStoryProgressPort) implements this. */
export interface StoryKitchenHost {
  readKitchen(): PrototypeCookingSnapshot | undefined;
  /** Story inventory pieces (= packs) by ingredient id. */
  stock(): Record<string, number>;
  commitKitchen(input: { cooking: PrototypeCookingSnapshot; consume: PackCount; transactionId: string | null }): { ok: true; code: "applied" | "already_applied" } | { ok: false; reason: string };
}

export interface StoryCookingDeps {
  host: StoryKitchenHost;
  catalogue: PrototypeCatalogue;
  rules: PrototypeRules;
  /** Recipe a brand-new story kitchen starts from (recipe.prototype.clear_chicken). */
  startingRecipe: PrototypeRecipe;
  /** Story event ids completed so far (the story GameSession is the source). Read on every operation. */
  completedEventIds: () => readonly string[];
}

export type StoryCookingResult<T> = { ok: true; value: T } | { ok: false; reason: string };

export const contestTransactionId = (contestId: string, submissionId: string): string => `${CONTEST_PREFIX}${contestId}:${submissionId}`;

/** The kitchen opens once the prologue unlocks the ingredients and the clear-stock technique of the starter recipe. */
export const isStoryKitchenUnlocked = (completedEventIds: readonly string[]): boolean => completedEventIds.includes(STORY_KITCHEN_UNLOCK_EVENT);

export class StoryCookingSession {
  private constructor(private snapshotState: PrototypeCookingSnapshot, private readonly deps: StoryCookingDeps) {}

  /** Resumes the committed story kitchen or starts a fresh one (nothing is written until the first edit). */
  static open(deps: StoryCookingDeps): StoryCookingResult<StoryCookingSession> {
    if (!isStoryKitchenUnlocked(deps.completedEventIds())) return { ok: false, reason: "story_kitchen_locked" };
    try {
      const stored = deps.host.readKitchen();
      const session = stored ? hydrate(stored, deps) : new PrototypeCookingSession(deps.startingRecipe, {}, deps.catalogue, deps.rules, new Set(deps.completedEventIds()), "unlimited");
      return { ok: true, value: new StoryCookingSession(session.snapshot, deps) };
    } catch (error) {
      return { ok: false, reason: error instanceof Error ? error.message : "story_cooking_load_failed" };
    }
  }

  get snapshot(): PrototypeCookingSnapshot { return structuredClone(this.snapshotState); }

  /** Packs the current recipe needs and what is missing; display-only, changes nothing. */
  packStatus(): { required: PackCount; missing: PackCount } {
    const required = packsRequired(this.snapshotState.recipe, this.deps.catalogue);
    return { required, missing: missingPacks(this.deps.host.stock(), required) };
  }

  /** Read-only: previewing never consumes, records or changes anything. */
  preview(): ReturnType<PrototypeCookingSession["preview"]> {
    const session = hydrate(this.snapshotState, this.deps);
    const preview = session.preview();
    const stock = this.deps.host.stock();
    const inventory = {
      ...session.snapshot.inventory,
      quantitiesGrams: Object.fromEntries(this.deps.catalogue.ingredients.map((item) => [
        item.id,
        (stock[item.id] ?? 0) * item.referenceQuantityGrams,
      ])),
    };
    return {
      ...preview,
      inventory: previewPrototypeTasting(inventory, this.snapshotState.recipe, this.deps.catalogue),
    };
  }

  /** Apply a draft edit atomically (no stock is consumed by editing). */
  edit<T>(operation: (session: PrototypeCookingSession) => T): StoryCookingResult<T> {
    return this.commit((session) => ({ value: operation(session), transactionId: null }));
  }

  /** Taste the current recipe, consuming its packs. Idempotent per transactionId: a repeat consumes nothing. */
  confirmTasting(transactionId: string, improvementReasonKey?: string): StoryCookingResult<EvaluationResult> {
    if (transactionId.startsWith(CONTEST_PREFIX)) return { ok: false, reason: "reserved_transaction_prefix" };
    return this.commit((session) => ({ value: session.confirmTasting(transactionId, improvementReasonKey), transactionId }));
  }

  /** Enter the current recipe in a contest: a real tasting (and consumption) of this recipe under a contest transaction id. */
  submitContestEntry(contestId: string, submissionId: string): StoryCookingResult<EvaluationResult> {
    if (!contestId || !submissionId || contestId.includes(":")) return { ok: false, reason: "contest_entry_ids_invalid" };
    const transactionId = contestTransactionId(contestId, submissionId);
    return this.commit((session) => ({ value: session.confirmTasting(transactionId), transactionId }));
  }

  /**
   * Score of an existing entry, computed with the shared ContestJudge from the stored evaluation (stable across reloads).
   * `null` when that dish was never entered: a score cannot create an entry.
   */
  contestResult(definition: ContestDefinition, submissionId: string): StoryCookingResult<ContestResult | null> {
    const transactionId = contestTransactionId(definition.id, submissionId);
    const entry = (this.snapshotState.tastingHistory ?? []).find((candidate) => candidate.transactionId === transactionId);
    if (!entry) return { ok: true, value: null };
    const scores = entry.evaluation.scores;
    try {
      return {
        ok: true,
        value: new ContestJudge(definition).submit({
          submissionId,
          contestId: definition.id,
          tasteScore: { total: scores.taste },
          supplementalScores: { visual: scores.visual, novelty: scores.novelty, regionalIdentity: scores.regionalIdentity, costEfficiency: scores.costEfficiency },
        }),
      };
    } catch (error) {
      return { ok: false, reason: error instanceof Error ? error.message : "contest_scoring_failed" };
    }
  }

  /** Facts for StoryMapController, derived only from committed tastings. */
  objectiveFacts(): StoryObjectiveFacts { return objectiveFactsFromSnapshot(this.snapshotState); }

  private commit<T>(operation: (session: PrototypeCookingSession) => { value: T; transactionId: string | null }): StoryCookingResult<T> {
    try {
      const trial = hydrate(this.snapshotState, this.deps);
      const { value, transactionId } = operation(trial);
      const cooking = trial.snapshot;
      const consume = transactionId === null ? {} : packsRequired(cooking.recipe, this.deps.catalogue);
      const committed = this.deps.host.commitKitchen({ cooking, consume, transactionId });
      if (!committed.ok) return { ok: false, reason: committed.reason };
      this.snapshotState = committed.code === "already_applied"
        ? this.deps.host.readKitchen() ?? this.snapshotState
        : cooking;
      return { ok: true, value };
    } catch (error) {
      return { ok: false, reason: error instanceof Error ? error.message : "story_cooking_edit_failed" };
    }
  }
}

/** Facts from a committed kitchen snapshot (pure). A missing kitchen has no facts. */
export function objectiveFactsFromSnapshot(snapshot: PrototypeCookingSnapshot | undefined): StoryObjectiveFacts {
  let facts: StoryObjectiveFacts = { completedRecipeExperiments: [], completedContestEntries: [] };
  for (const entry of snapshot?.tastingHistory ?? []) {
    for (const techniqueId of techniquesIn(entry.recipe)) facts = recordTechniqueUse(facts, techniqueId);
    if (entry.transactionId.startsWith(CONTEST_PREFIX)) {
      const contestId = entry.transactionId.slice(CONTEST_PREFIX.length).split(":")[0]!;
      if (contestId) facts = recordContestResult(facts, { contestId });
    }
  }
  return facts;
}

/** What the map needs without opening the kitchen. */
export const readStoryObjectiveFacts = (host: Pick<StoryKitchenHost, "readKitchen">): StoryObjectiveFacts => objectiveFactsFromSnapshot(host.readKitchen());

/**
 * A live, editable cooking session for the shared kitchen screen, resumed from the committed story kitchen (or the starter
 * recipe). Edits are committed by the caller through `StoryKitchenHost.commitKitchen`; this never writes anything itself.
 */
export function openLiveStorySession(deps: StoryCookingDeps): StoryCookingResult<PrototypeCookingSession> {
  if (!isStoryKitchenUnlocked(deps.completedEventIds())) return { ok: false, reason: "story_kitchen_locked" };
  try {
    const stored = deps.host.readKitchen();
    return { ok: true, value: stored ? hydrate(stored, deps) : new PrototypeCookingSession(deps.startingRecipe, {}, deps.catalogue, deps.rules, new Set(deps.completedEventIds()), "unlimited") };
  } catch (error) {
    return { ok: false, reason: error instanceof Error ? error.message : "story_cooking_load_failed" };
  }
}

/** Rebuild a cooking session from a snapshot with the CURRENT story unlocks (the shared session validates everything). */
function hydrate(snapshot: PrototypeCookingSnapshot, deps: StoryCookingDeps): PrototypeCookingSession {
  const memory = new MemoryPrototypeCookingSavePort();
  memory.write("hydrate", { schemaVersion: 3, rulesVersion: deps.rules.rulesVersion, savedAt: new Date().toISOString(), state: structuredClone(snapshot) });
  return PrototypeCookingSession.load(memory, "hydrate", deps.catalogue, deps.rules, new Set(deps.completedEventIds()), "unlimited");
}

function techniquesIn(recipe: PrototypeRecipe): string[] {
  const ids = [
    ...recipe.broth.sourceItems.map((item) => item.techniqueId),
    ...recipe.seasonings.map((line) => line.techniqueId),
    ...recipe.slots.map((slot) => slot?.techniqueId ?? ""),
  ];
  return [...new Set(ids.filter((id) => id))];
}
