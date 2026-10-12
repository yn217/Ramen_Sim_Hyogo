export type GoalCondition =
  | { kind: "eventComplete"; eventId: string }
  | { kind: "recipeAction"; techniqueId?: string; requiredCount: number }
  | { kind: "regionVisit"; regionId: string }
  | { kind: "contestSubmitted"; contestId: string };

export interface QuestDefinition {
  id: string;
  titleKey: string;
  descriptionKey: string;
  type: "main" | "regional" | "cooking" | "festival" | "daily";
  conditions: GoalCondition[];
  prerequisiteIds: string[];
}

/** Facts come from accepted commands or persisted results, never from UI clicks. */
export interface QuestFacts {
  completedEventIds: readonly string[];
  visitedRegionIds: readonly string[];
  submittedContestIds: readonly string[];
  recipeActions: readonly { id: string; techniqueId?: string }[];
}

export interface QuestView {
  id: string;
  progress: number;
  target: number;
  status: "locked" | "available" | "active" | "complete";
}

export class QuestService {
  constructor(private readonly definitions: readonly QuestDefinition[]) {
    const ids = new Set(definitions.map((quest) => quest.id));
    if (ids.size !== definitions.length) throw new Error("duplicate_quest_id");
    for (const quest of definitions) {
      if (quest.conditions.length === 0) throw new Error("quest_without_conditions");
      for (const id of quest.prerequisiteIds) if (!ids.has(id)) throw new Error("unknown_quest_prerequisite");
      for (const condition of quest.conditions) if (condition.kind === "recipeAction" && (!Number.isSafeInteger(condition.requiredCount) || condition.requiredCount < 1)) throw new Error("invalid_quest_target");
    }
    const visiting = new Set<string>();
    const visited = new Set<string>();
    const visit = (id: string): void => {
      if (visiting.has(id)) throw new Error("quest_dependency_cycle");
      if (visited.has(id)) return;
      visiting.add(id);
      this.definitions.find((quest) => quest.id === id)!.prerequisiteIds.forEach(visit);
      visiting.delete(id);
      visited.add(id);
    };
    ids.forEach(visit);
  }

  list(facts: QuestFacts, trackedQuestId: string | null = null): QuestView[] {
    const views = new Map<string, QuestView>();
    const build = (quest: QuestDefinition): QuestView => {
      const cached = views.get(quest.id);
      if (cached) return cached;
      let progress = 0;
      let target = 0;
      for (const condition of quest.conditions) {
        const count = condition.kind === "recipeAction" ? condition.requiredCount : 1;
        target += count;
        if (condition.kind === "eventComplete") progress += Number(facts.completedEventIds.includes(condition.eventId));
        if (condition.kind === "regionVisit") progress += Number(facts.visitedRegionIds.includes(condition.regionId));
        if (condition.kind === "contestSubmitted") progress += Number(facts.submittedContestIds.includes(condition.contestId));
        if (condition.kind === "recipeAction") progress += Math.min(count, new Set(facts.recipeActions.filter((action) => !condition.techniqueId || action.techniqueId === condition.techniqueId).map((action) => action.id)).size);
      }
      const unlocked = quest.prerequisiteIds.every((id) => build(this.definitions.find((item) => item.id === id)!).status === "complete");
      const status = !unlocked ? "locked" : progress === target ? "complete" : trackedQuestId === quest.id ? "active" : "available";
      const view: QuestView = { id: quest.id, progress, target, status };
      views.set(quest.id, view);
      return view;
    };
    return this.definitions.map(build);
  }

  track(questId: string | null): string | null {
    if (questId !== null && !this.definitions.some((quest) => quest.id === questId)) throw new Error("unknown_quest_id");
    return questId;
  }
}
