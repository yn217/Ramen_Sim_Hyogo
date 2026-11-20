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
  titleKey: string;
  descriptionKey: string;
  type: QuestDefinition["type"];
  regionId?: string;
  progress: number;
  target: number;
  status: "locked" | "available" | "active" | "complete";
}

const QUEST_TYPES = new Set<QuestDefinition["type"]>(["main", "regional", "cooking", "festival", "daily"]);

export class QuestService {
  private readonly definitions: readonly QuestDefinition[];

  constructor(definitions: readonly QuestDefinition[]) {
    if (!Array.isArray(definitions)) throw new Error("invalid_quest_catalog");
    const ids = new Set<string>();
    for (const quest of definitions) {
      if (!quest || !isNonEmptyId(quest.id) || !isNonEmptyId(quest.titleKey) || !isNonEmptyId(quest.descriptionKey)) throw new Error("invalid_quest_definition");
      if (!QUEST_TYPES.has(quest.type)) throw new Error("invalid_quest_type");
      if (ids.has(quest.id)) throw new Error("duplicate_quest_id");
      ids.add(quest.id);
    }
    for (const quest of definitions) {
      if (!Array.isArray(quest.conditions) || quest.conditions.length === 0) throw new Error("quest_without_conditions");
      if (!Array.isArray(quest.prerequisiteIds)) throw new Error("invalid_quest_prerequisites");
      const prerequisites = new Set<string>();
      for (const id of quest.prerequisiteIds) {
        if (!isNonEmptyId(id) || prerequisites.has(id)) throw new Error("invalid_quest_prerequisites");
        if (id === quest.id) throw new Error("quest_dependency_cycle");
        if (!ids.has(id)) throw new Error("unknown_quest_prerequisite");
        prerequisites.add(id);
      }
      const conditions = new Set<string>();
      for (const condition of quest.conditions) {
        if (!condition || typeof condition !== "object") throw new Error("invalid_quest_condition");
        let key: string;
        switch (condition.kind) {
          case "eventComplete":
            if (!isNonEmptyId(condition.eventId)) throw new Error("invalid_quest_condition");
            key = `${condition.kind}:${condition.eventId}`;
            break;
          case "regionVisit":
            if (!isNonEmptyId(condition.regionId)) throw new Error("invalid_quest_condition");
            key = `${condition.kind}:${condition.regionId}`;
            break;
          case "contestSubmitted":
            if (!isNonEmptyId(condition.contestId)) throw new Error("invalid_quest_condition");
            key = `${condition.kind}:${condition.contestId}`;
            break;
          case "recipeAction":
            if (!Number.isSafeInteger(condition.requiredCount) || condition.requiredCount < 1 || (condition.techniqueId !== undefined && !isNonEmptyId(condition.techniqueId))) throw new Error("invalid_quest_target");
            key = `${condition.kind}:${condition.techniqueId ?? "*"}`;
            break;
          default:
            throw new Error("invalid_quest_condition");
        }
        if (conditions.has(key)) throw new Error("duplicate_quest_condition");
        conditions.add(key);
      }
    }
    const visiting = new Set<string>();
    const visited = new Set<string>();
    const visit = (id: string): void => {
      if (visiting.has(id)) throw new Error("quest_dependency_cycle");
      if (visited.has(id)) return;
      visiting.add(id);
      definitions.find((quest) => quest.id === id)!.prerequisiteIds.forEach(visit);
      visiting.delete(id);
      visited.add(id);
    };
    ids.forEach(visit);
    this.definitions = definitions.map((quest: QuestDefinition) => ({
      ...quest,
      conditions: quest.conditions.map((condition) => ({ ...condition })),
      prerequisiteIds: [...quest.prerequisiteIds],
    }));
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
      const regionCondition = quest.conditions.find((condition) => condition.kind === "regionVisit");
      const view: QuestView = {
        id: quest.id,
        titleKey: quest.titleKey,
        descriptionKey: quest.descriptionKey,
        type: quest.type,
        ...(regionCondition ? { regionId: regionCondition.regionId } : {}),
        progress,
        target,
        status,
      };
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

function isNonEmptyId(value: unknown): value is string {
  return typeof value === "string" && value.length > 0 && value.trim() === value;
}
