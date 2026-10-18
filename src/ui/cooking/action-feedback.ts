/**
 * Which slot tiles should briefly react after the recipe changed (Issue #81): a topping was added, or a technique / variant
 * was applied. Pure view helper — it reads two recipe snapshots and returns labels; it never changes the recipe, and the
 * labels can be dropped (reduced motion, skipped, unmounted) without any effect on game state.
 */
export interface FeedbackSlot { ingredientId: string; techniqueId: string | null; variantState: string }
export type SlotFeedback = "added" | "cooked";

/** More changed slots than this means a load / reset / bulk edit rather than one player action: no per-slot fanfare. */
export const MAX_FEEDBACK_SLOTS = 2;

export function diffSlotFeedback(previous: readonly (FeedbackSlot | null)[] | undefined, next: readonly (FeedbackSlot | null)[]): ReadonlyMap<number, SlotFeedback> {
  const result = new Map<number, SlotFeedback>();
  if (!previous) return result;
  next.forEach((slot, index) => {
    const before = previous[index] ?? null;
    if (!slot) return;
    if (!before || before.ingredientId !== slot.ingredientId) result.set(index, "added");
    else if (before.techniqueId !== slot.techniqueId || before.variantState !== slot.variantState) result.set(index, "cooked");
  });
  return result.size > MAX_FEEDBACK_SLOTS ? new Map() : result;
}
