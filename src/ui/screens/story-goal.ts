/**
 * The player's current story goal for the kitchen HUD (Issue #82): the first main-story event that is not completed and whose
 * prerequisites are all done. Pure and read-only; it grants nothing and never touches the save. Returns null when the main
 * story is finished (or no event is open), so the HUD simply shows no goal.
 */
export interface StoryGoalEvent { id: string; category: string; titleKey: string; requiresCompleted: readonly string[] }

export function nextStoryGoal<T extends StoryGoalEvent>(events: readonly T[], completedEventIds: readonly string[]): T | null {
  const done = new Set(completedEventIds);
  return events.find((event) => event.category === "main" && !done.has(event.id) && event.requiresCompleted.every((id) => done.has(id))) ?? null;
}
