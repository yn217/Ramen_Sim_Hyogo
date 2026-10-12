import { PrototypeCookingSession } from "../../core/application/prototype-cooking-session.js";
import type { EvaluationResult, PrototypeCatalogue, PrototypeRecipe, PrototypeRules } from "../../systems/cooking/prototype/index.js";
import type { PrototypeCookingSnapshot } from "../../systems/cooking/prototype/session-state.js";
import { MemoryPrototypeCookingSavePort, type PrototypeCookingSavePort } from "../../systems/save/prototype-cooking-save.js";
import { scoreContestEntry, type ContestDefinition, type ContestResult } from "../../systems/economy/contest-judge.js";
import { recordContestResult, recordTechniqueUse } from "./story-objective-adapter.js";
import type { StoryObjectiveFacts } from "./story-map-session.js";

/**
 * Story-mode cooking. Cooking maths, plating and scoring are the shared PrototypeCookingSession; this wrapper only adds:
 *  - a story-only save slot (never the free-cooking slot) so the two modes cannot mix;
 *  - unlocks taken from the story's completed events (the session itself rejects anything not unlocked);
 *  - atomic edits: every change is applied to a trial copy, saved, and adopted only if the save succeeded;
 *  - objective facts DERIVED from the persisted tasting history, so there is no second store that could disagree:
 *      recipe_experiment  <- a technique present in a recipe that was actually tasted (confirmTasting)
 *      contest_entry      <- a tasting whose transaction id is `contest:<contestId>:<submissionId>`
 *    Opening the screen, editing a draft or previewing a tasting never creates a fact.
 *
 * Inventory boundary: PrototypeCookingSession counts grams, the story GameSession counts pieces and no conversion spec
 * exists, so this does NOT convert or draw down the story stock. It runs with the "unlimited" policy (same as free mode)
 * and the transaction ids make a repeated tasting a no-op. A real draw-down needs the grams<->pieces specification.
 */
export const STORY_COOKING_SLOT_ID = "story-cooking-slot-1";
export const STORY_COOKING_INVENTORY_BOUNDARY = "grams_vs_pieces_conversion_unspecified" as const;
const CONTEST_PREFIX = "contest:";

export interface StoryCookingDeps {
  port: PrototypeCookingSavePort;
  catalogue: PrototypeCatalogue;
  rules: PrototypeRules;
  /** Recipe a brand-new story kitchen starts from. */
  startingRecipe: PrototypeRecipe;
  /** Story event ids completed so far (the story GameSession is the source). Read on every operation. */
  completedEventIds: () => readonly string[];
  slotId?: string;
}

export type StoryCookingResult<T> = { ok: true; value: T } | { ok: false; reason: string };

export const contestTransactionId = (contestId: string, submissionId: string): string => `${CONTEST_PREFIX}${contestId}:${submissionId}`;

export class StoryCookingSession {
  private constructor(private session: PrototypeCookingSession, private readonly deps: StoryCookingDeps) {}

  private static unlocked(deps: StoryCookingDeps): ReadonlySet<string> { return new Set(deps.completedEventIds()); }
  private static slot(deps: StoryCookingDeps): string { return deps.slotId ?? STORY_COOKING_SLOT_ID; }

  /** Resumes the story kitchen if its slot exists, otherwise starts a fresh one (not written until the first edit). */
  static open(deps: StoryCookingDeps): StoryCookingResult<StoryCookingSession> {
    try {
      const slot = StoryCookingSession.slot(deps);
      const unlocked = StoryCookingSession.unlocked(deps);
      const session = deps.port.read(slot)
        ? PrototypeCookingSession.load(deps.port, slot, deps.catalogue, deps.rules, unlocked, "unlimited")
        : new PrototypeCookingSession(deps.startingRecipe, {}, deps.catalogue, deps.rules, unlocked, "unlimited");
      return { ok: true, value: new StoryCookingSession(session, deps) };
    } catch (error) {
      return { ok: false, reason: error instanceof Error ? error.message : "story_cooking_load_failed" };
    }
  }

  get snapshot(): PrototypeCookingSnapshot { return this.session.snapshot; }

  /** Read-only: previewing never consumes, records or changes anything. */
  preview(): ReturnType<PrototypeCookingSession["preview"]> { return this.session.preview(); }

  /** Apply any cooking edit atomically: trial copy -> edit -> save -> adopt. A failure leaves the live kitchen untouched. */
  edit<T>(operation: (session: PrototypeCookingSession) => T): StoryCookingResult<T> {
    try {
      const trial = this.cloneWithCurrentUnlocks();
      const value = operation(trial);
      trial.save(this.deps.port, StoryCookingSession.slot(this.deps));
      this.session = trial;
      return { ok: true, value };
    } catch (error) {
      return { ok: false, reason: error instanceof Error ? error.message : "story_cooking_edit_failed" };
    }
  }

  /** Taste the current recipe. Idempotent per transactionId; saved before it counts. */
  confirmTasting(transactionId: string, improvementReasonKey?: string): StoryCookingResult<EvaluationResult> {
    if (transactionId.startsWith(CONTEST_PREFIX)) return { ok: false, reason: "reserved_transaction_prefix" };
    return this.edit((session) => session.confirmTasting(transactionId, improvementReasonKey));
  }

  /** Enter the current recipe in a contest: a real tasting of this recipe under a contest transaction id. */
  submitContestEntry(contestId: string, submissionId: string): StoryCookingResult<EvaluationResult> {
    if (!contestId || !submissionId || contestId.includes(":")) return { ok: false, reason: "contest_entry_ids_invalid" };
    return this.edit((session) => session.confirmTasting(contestTransactionId(contestId, submissionId)));
  }

  /** Contest outcome recomputed from the persisted entry (so it is stable across reloads). `null` when no such entry exists. */
  contestResult(definition: ContestDefinition, submissionId: string): StoryCookingResult<ContestResult | null> {
    const transactionId = contestTransactionId(definition.id, submissionId);
    const entry = (this.session.snapshot.tastingHistory ?? []).find((candidate) => candidate.transactionId === transactionId);
    if (!entry) return { ok: true, value: null };
    const scores = entry.evaluation.scores;
    try {
      return {
        ok: true,
        value: scoreContestEntry(definition, {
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

  /** Facts for StoryMapController, derived only from tastings that were saved. */
  objectiveFacts(): StoryObjectiveFacts {
    let facts: StoryObjectiveFacts = { completedRecipeExperiments: [], completedContestEntries: [] };
    for (const entry of this.session.snapshot.tastingHistory ?? []) {
      for (const techniqueId of techniquesIn(entry.recipe)) facts = recordTechniqueUse(facts, techniqueId);
      if (entry.transactionId.startsWith(CONTEST_PREFIX)) {
        const contestId = entry.transactionId.slice(CONTEST_PREFIX.length).split(":")[0]!;
        if (contestId) facts = recordContestResult(facts, { contestId });
      }
    }
    return facts;
  }

  private cloneWithCurrentUnlocks(): PrototypeCookingSession {
    const memory = new MemoryPrototypeCookingSavePort();
    this.session.save(memory, "clone");
    return PrototypeCookingSession.load(memory, "clone", this.deps.catalogue, this.deps.rules, StoryCookingSession.unlocked(this.deps), "unlimited");
  }
}

function techniquesIn(recipe: PrototypeRecipe): string[] {
  const ids = [
    ...recipe.broth.sourceItems.map((item) => item.techniqueId),
    ...recipe.seasonings.map((line) => line.techniqueId),
    ...recipe.slots.map((slot) => slot?.techniqueId ?? ""),
  ];
  return [...new Set(ids.filter((id) => id))];
}
