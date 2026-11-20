import type { PrototypeTastingHistoryEntry } from "../cooking/prototype/session-state.js";

export interface PrototypeRecipeComparison {
  before: PrototypeTastingHistoryEntry;
  after: PrototypeTastingHistoryEntry;
  changes: string[];
  sameRulesVersion: boolean;
  scoreDeltas?: PrototypeTastingHistoryEntry["evaluation"]["scores"];
}

/** Compares stored results only; it never re-evaluates either recipe under current rules. */
export function comparePrototypeTastings(
  history: readonly PrototypeTastingHistoryEntry[],
  beforeTransactionId: string,
  afterTransactionId: string,
): PrototypeRecipeComparison {
  if (!beforeTransactionId || !afterTransactionId || beforeTransactionId === afterTransactionId) throw new Error("invalid_recipe_comparison");
  const before = history.find((entry) => entry.transactionId === beforeTransactionId);
  const after = history.find((entry) => entry.transactionId === afterTransactionId);
  if (!before || !after) throw new Error("tasting_revision_not_found");
  if (before.recipeId !== after.recipeId) throw new Error("recipe_id_mismatch");

  const sameRulesVersion = before.rulesVersion === after.rulesVersion;
  // changesFromPrevious belongs to the preceding tasting, which may not be
  // the entry selected as `before` (and may no longer exist in retained history).
  const changes: string[] = [];
  for (const field of ["broth", "noodles", "seasonings", "vesselId"] as const) {
    if (JSON.stringify(before.recipe[field]) !== JSON.stringify(after.recipe[field])) changes.push(field);
  }
  for (let i = 0; i < 12; i++) {
    if (JSON.stringify(before.recipe.slots[i]) !== JSON.stringify(after.recipe.slots[i])) changes.push(`slot:${i}`);
  }
  const scoreDeltas = sameRulesVersion
    ? Object.fromEntries(Object.keys(before.evaluation.scores).map((key) => {
      const axis = key as keyof typeof before.evaluation.scores;
      return [axis, after.evaluation.scores[axis] - before.evaluation.scores[axis]];
    })) as PrototypeTastingHistoryEntry["evaluation"]["scores"]
    : undefined;

  return {
    before: structuredClone(before),
    after: structuredClone(after),
    changes,
    sameRulesVersion,
    ...(scoreDeltas ? { scoreDeltas } : {}),
  };
}
