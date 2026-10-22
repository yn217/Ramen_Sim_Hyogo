export type EventObjective =
  | { type: "dialogue_complete"; dialogueId?: string }
  | { type: "objective_complete"; objectiveId?: string }
  | { type: "recipe_experiment"; techniqueId?: string }
  | { type: "contest_entry"; contestId?: string };

export type EventReward =
  | { kind: "unlockIngredient"; id: string }
  | { kind: "unlockTechnique"; id: string }
  | { kind: "money"; amount: number }
  | { kind: "setFlag"; id: string };
export interface EventRepeat { mode: "once" | "seasonal"; season?: string; occurrenceKey?: string; oncePerOccurrence?: boolean; }

export interface GameEvent {
  id: string;
  requiresCompleted?: string[];
  dialogue?: string;
  dialogueId?: string;
  objective?: EventObjective;
  rewards?: EventReward[];
  repeat?: EventRepeat;
}

export interface EventState {
  completedEventIds: string[];
  unlockedIngredientIds: string[];
  unlockedTechniqueIds: string[];
  flags: string[];
  money: number;
  occurrenceHistory?: string[];
  ingredientUnlockGameDays?: Record<string, number>;
  techniqueUnlockGameDays?: Record<string, number>;
  visitedRegions?: Record<string, RegionVisitRecord>;
}

export interface RegionVisitRecord {
  firstVisitedGameDay: number;
  visitIds: string[];
}

export interface EventContext {
  gameDay?: number;
  completedEventIds?: Iterable<string>;
  completedDialogues?: Iterable<string>;
  completedObjectives?: Iterable<string>;
  completedRecipeExperiments?: Iterable<string>;
  completedContestEntries?: Iterable<string>;
}

/** Data needed by the owning save boundary to independently validate one Story event transition. */
export interface EventCompletionProof {
  eventId: string;
  occurrenceId: string;
  context: EventContext;
}

export interface EventResult {
  applied: boolean;
  reason: "applied" | "already_applied" | "requirements_not_met" | "objective_not_met" | "invalid_reward" | "invalid_game_day";
  state: EventState;
}

const unique = (values: Iterable<string>): string[] => [...new Set(values)];

export class EventEngine {
  private current: EventState;

  constructor(state: EventState) { this.current = this.clone(state); }
  getState(): EventState { return this.clone(this.current); }

  canComplete(event: GameEvent, context: EventContext = {}): boolean {
    const completed = new Set(context.completedEventIds ?? this.current.completedEventIds);
    if ((event.requiresCompleted ?? []).some((id) => !completed.has(id))) return false;
    const objective = event.objective;
    if (!objective) return true;
    if (objective.type === "dialogue_complete") {
      const dialogueId = objective.dialogueId ?? event.dialogueId;
      return dialogueId === undefined || new Set(context.completedDialogues ?? []).has(dialogueId);
    }
    if (objective.type === "objective_complete") return objective.objectiveId === undefined || new Set(context.completedObjectives ?? []).has(objective.objectiveId);
    if (objective.type === "recipe_experiment") return new Set(context.completedRecipeExperiments ?? []).has(objective.techniqueId ?? event.id);
    return new Set(context.completedContestEntries ?? []).has(objective.contestId ?? event.id);
  }

  complete(event: GameEvent, occurrenceId: string, context: EventContext = {}): EventResult {
    const key = `${event.id}:${occurrenceId.trim()}`;
    const history = new Set(this.current.occurrenceHistory ?? []);
    if (history.has(key) || ((event.repeat?.mode ?? "once") === "once" && this.current.completedEventIds.includes(event.id))) {
      return { applied: false, reason: "already_applied", state: this.clone(this.current) };
    }
    const completed = new Set(context.completedEventIds ?? this.current.completedEventIds);
    if ((event.requiresCompleted ?? []).some((id) => !completed.has(id))) {
      return { applied: false, reason: "requirements_not_met", state: this.clone(this.current) };
    }
    if (!this.canComplete(event, context)) {
      return { applied: false, reason: "objective_not_met", state: this.clone(this.current) };
    }
    if (context.gameDay !== undefined && (!Number.isSafeInteger(context.gameDay) || context.gameDay < 1)) return { applied: false, reason: "invalid_game_day", state: this.clone(this.current) };
    const moneyRewards = (event.rewards ?? []).filter((reward): reward is Extract<EventReward, { kind: "money" }> => reward.kind === "money");
    let rewardTotal = 0;
    for (const reward of moneyRewards) {
      if (!Number.isSafeInteger(reward.amount) || reward.amount < 0) return { applied: false, reason: "invalid_reward", state: this.clone(this.current) };
      rewardTotal += reward.amount;
      if (!Number.isSafeInteger(rewardTotal)) return { applied: false, reason: "invalid_reward", state: this.clone(this.current) };
    }
    if (moneyRewards.length > 0 && (!Number.isSafeInteger(this.current.money) || this.current.money < 0 || !Number.isSafeInteger(this.current.money + rewardTotal))) {
      return { applied: false, reason: "invalid_reward", state: this.clone(this.current) };
    }
    const next = this.clone(this.current);
    for (const reward of event.rewards ?? []) {
      if (reward.kind === "unlockIngredient" && !next.unlockedIngredientIds.includes(reward.id)) {
        next.unlockedIngredientIds.push(reward.id);
        if (context.gameDay !== undefined) next.ingredientUnlockGameDays![reward.id] = context.gameDay;
      }
      if (reward.kind === "unlockTechnique" && !next.unlockedTechniqueIds.includes(reward.id)) {
        next.unlockedTechniqueIds.push(reward.id);
        if (context.gameDay !== undefined) next.techniqueUnlockGameDays![reward.id] = context.gameDay;
      }
      if (reward.kind === "setFlag" && !next.flags.includes(reward.id)) next.flags.push(reward.id);
      if (reward.kind === "money") next.money += reward.amount;
    }
    next.occurrenceHistory = unique([...(next.occurrenceHistory ?? []), key]);
    if (!next.completedEventIds.includes(event.id)) next.completedEventIds.push(event.id);
    this.current = next;
    return { applied: true, reason: "applied", state: this.clone(next) };
  }

  private clone(state: EventState): EventState {
    return {
      completedEventIds: unique(state.completedEventIds ?? []),
      unlockedIngredientIds: unique(state.unlockedIngredientIds ?? []),
      unlockedTechniqueIds: unique(state.unlockedTechniqueIds ?? []),
      flags: unique(state.flags ?? []),
      money: state.money,
      occurrenceHistory: unique(state.occurrenceHistory ?? []),
      ingredientUnlockGameDays: { ...(state.ingredientUnlockGameDays ?? {}) },
      techniqueUnlockGameDays: { ...(state.techniqueUnlockGameDays ?? {}) },
      visitedRegions: Object.fromEntries(Object.entries(state.visitedRegions ?? {}).map(([id, record]) => [id, { firstVisitedGameDay: record.firstVisitedGameDay, visitIds: [...record.visitIds] }])),
    };
  }
}
