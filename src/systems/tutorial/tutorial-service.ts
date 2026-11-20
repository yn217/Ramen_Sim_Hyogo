import type { GameCommand } from "../../core/state/commands.js";
import type { GameState } from "../../core/state/types.js";
import type { RecipeCommand } from "../cooking/recipes/recipe-editor.js";

export interface TutorialStep {
  id: string;
  version: number;
  contextScene: string;
  promptTextKey: string;
  completion: { type: "command_observed" | "event_completed" | "ui_confirm"; key: string };
  highlightTarget?: string;
  skippable: boolean;
  prerequisites: string[];
}

export interface TutorialProgress {
  version: number;
  completedStepIds: string[];
  skippedStepIds: string[];
  observedFacts?: string[];
}

type ObservedCommand = GameCommand | RecipeCommand;

export type TutorialCommittedFact =
  | { type: "command_observed"; key: string }
  | { type: "event_completed"; key: string }
  | { type: "ui_confirm"; key: string };

export interface TutorialServiceOptions {
  /** Extracts the current scene from app-owned state; no scene is inferred by this service. */
  selectContextScene?: (state: GameState) => string;
  /** Command keys are GameCommand discriminants, never UI control identifiers. */
  commandKey?: (command: ObservedCommand) => string;
}

const PROGRESS_VERSION = 1;
const identifier = (value: unknown): value is string => typeof value === "string" && value.trim().length > 0;

function validateCatalog(steps: readonly TutorialStep[]): void {
  if (!Array.isArray(steps)) throw new Error("invalid_tutorial_catalog");
  const byId = new Map<string, TutorialStep>();
  for (const step of steps) {
    if (!step || !identifier(step.id) || byId.has(step.id)) throw new Error("invalid_or_duplicate_tutorial_step_id");
    if (!Number.isSafeInteger(step.version) || step.version < 1) throw new Error("invalid_tutorial_step_version");
    if (!identifier(step.contextScene) || !identifier(step.promptTextKey)) throw new Error("invalid_tutorial_step_metadata");
    if (typeof step.skippable !== "boolean" || !Array.isArray(step.prerequisites)) throw new Error("invalid_tutorial_step_policy");
    if (!step.completion || !["command_observed", "event_completed", "ui_confirm"].includes(step.completion.type) || !identifier(step.completion.key)) {
      throw new Error("invalid_tutorial_completion");
    }
    if (step.completion.type === "command_observed" && !( ["BUY_INGREDIENTS", "BASIC_STOCK_RESTOCK", "CONFIRM_TASTING", "ADD_TOPPING", "REMOVE_TOPPING", "SET_COMPONENT", "SET_COMPONENT:soup", "UNDO", "REDO"] as string[]).includes(step.completion.key)) {
      throw new Error("unknown_tutorial_command");
    }
    if (step.highlightTarget !== undefined && !identifier(step.highlightTarget)) throw new Error("invalid_tutorial_highlight_target");
    if (new Set(step.prerequisites).size !== step.prerequisites.length || (step.prerequisites as unknown[]).some((id: unknown) => !identifier(id) || id === step.id)) {
      throw new Error("invalid_tutorial_prerequisites");
    }
    byId.set(step.id, step);
  }
  for (const step of steps) for (const prerequisite of step.prerequisites) if (!byId.has(prerequisite)) throw new Error("unknown_tutorial_prerequisite");
  const visiting = new Set<string>();
  const visited = new Set<string>();
  const visit = (id: string): void => {
    if (visiting.has(id)) throw new Error("tutorial_dependency_cycle");
    if (visited.has(id)) return;
    visiting.add(id);
    byId.get(id)!.prerequisites.forEach(visit);
    visiting.delete(id);
    visited.add(id);
  };
  byId.forEach((_step, id) => visit(id));
}

function validateProgress(value: unknown): TutorialProgress {
  if (!value || typeof value !== "object") throw new Error("invalid_tutorial_progress");
  const progress = value as Partial<TutorialProgress>;
  if (progress.version !== PROGRESS_VERSION || !Array.isArray(progress.completedStepIds) || !Array.isArray(progress.skippedStepIds) ||
      [...progress.completedStepIds, ...progress.skippedStepIds].some((id) => !identifier(id)) ||
      new Set(progress.completedStepIds).size !== progress.completedStepIds.length || new Set(progress.skippedStepIds).size !== progress.skippedStepIds.length ||
      progress.completedStepIds.some((id) => progress.skippedStepIds!.includes(id)) ||
      (progress.observedFacts !== undefined && (!Array.isArray(progress.observedFacts) || progress.observedFacts.some((fact) => !identifier(fact)) || new Set(progress.observedFacts).size !== progress.observedFacts.length))) throw new Error("invalid_tutorial_progress");
  return { version: PROGRESS_VERSION, completedStepIds: [...progress.completedStepIds], skippedStepIds: [...progress.skippedStepIds], observedFacts: [...(progress.observedFacts ?? [])] };
}

/** Engine-independent tutorial progression. Persist serialize() output with the save system. */
export class TutorialService {
  private readonly steps: readonly TutorialStep[];
  private readonly observedFacts = new Set<string>();
  private progress: TutorialProgress;
  private readonly selectContextScene: (state: GameState) => string;
  private readonly commandKey: (command: ObservedCommand) => string;

  constructor(steps: readonly TutorialStep[], initialProgress: TutorialProgress = { version: PROGRESS_VERSION, completedStepIds: [], skippedStepIds: [] }, options: TutorialServiceOptions = {}) {
    validateCatalog(steps);
    this.steps = structuredClone(steps);
    this.progress = validateProgress(initialProgress);
    for (const fact of this.progress.observedFacts ?? []) this.observedFacts.add(fact);
    this.selectContextScene = options.selectContextScene ?? (() => "");
    this.commandKey = options.commandKey ?? ((command) => command.type === "SET_COMPONENT" ? `${command.type}:${command.component}` : command.type);
    const knownIds = new Set(steps.map((step) => step.id));
    if ([...this.progress.completedStepIds, ...this.progress.skippedStepIds].some((id) => !knownIds.has(id))) throw new Error("unknown_tutorial_progress_step");
  }

  next(state: GameState, progress: TutorialProgress = this.progress): TutorialStep | null {
    const current = this.validateAgainstCatalog(progress);
    const finished = new Set([...current.completedStepIds, ...current.skippedStepIds]);
    const scene = this.selectContextScene(state);
    const step = this.steps.find((item) => !finished.has(item.id) && item.contextScene === scene && item.prerequisites.every((id) => finished.has(id)));
    return step ? structuredClone(step) : null;
  }

  /** Records only an already committed game command. Failed or replayed no-op commands must not be sent here. */
  onCommandCommitted(command: ObservedCommand): void {
    const key = this.commandKey(command);
    if (!identifier(key)) throw new Error("invalid_tutorial_command_key");
    this.recordFact(`command_observed\0${key}`);
  }

  /** Records an event only after its owning game system has committed it. */
  onEventCompleted(eventId: string): void {
    if (!identifier(eventId)) throw new Error("invalid_tutorial_event_id");
    this.recordFact(`event_completed\0${eventId}`);
  }

  /** Returns the progress that would result from a committed event without mutating this service. */
  withEventCompleted(progress: TutorialProgress, eventId: string): TutorialProgress {
    if (!identifier(eventId)) throw new Error("invalid_tutorial_event_id");
    const current = this.validateAgainstCatalog(progress);
    const fact = `event_completed\0${eventId}`;
    return { ...current, observedFacts: [...new Set([...(current.observedFacts ?? []), fact])] };
  }

  /** Completes an event-driven step in the same save transaction as its owning event. */
  completeTriggeredEventStep(eventId: string, progress: TutorialProgress = this.progress): TutorialProgress {
    const current = this.validateAgainstCatalog(progress);
    const finished = new Set([...current.completedStepIds, ...current.skippedStepIds]);
    const step = this.steps.find((item) => item.completion.type === "event_completed" && item.completion.key === eventId &&
      !finished.has(item.id) && item.prerequisites.every((id) => finished.has(id)));
    if (!step || !this.isSatisfied(step)) return this.serialize();
    current.completedStepIds.push(step.id);
    this.observedFacts.delete(`event_completed\0${eventId}`);
    this.progress = { ...current, observedFacts: [...this.observedFacts] };
    return this.serialize();
  }

  /** UI confirmation is explicit, but cannot satisfy command/event completion contracts. */
  onUiConfirmed(key: string): void {
    if (!identifier(key)) throw new Error("invalid_tutorial_confirmation_key");
    this.recordFact(`ui_confirm\0${key}`);
  }

  /** Marks the currently eligible step complete when its injected completion fact exists. */
  complete(stepId: string, state: GameState, progress: TutorialProgress = this.progress): TutorialProgress {
    const step = this.next(state, progress);
    if (!step || step.id !== stepId) throw new Error("tutorial_step_not_ready");
    if (!this.isSatisfied(step)) throw new Error("tutorial_completion_condition_not_met");
    const updated = this.validateAgainstCatalog(progress);
    updated.completedStepIds.push(stepId);
    this.observedFacts.delete(`${step.completion.type}\0${step.completion.key}`);
    this.progress = { ...updated, observedFacts: [...this.observedFacts] };
    return this.serialize();
  }

  skip(stepId: string, progress: TutorialProgress = this.progress): TutorialProgress {
    const current = this.validateAgainstCatalog(progress);
    const finished = new Set([...current.completedStepIds, ...current.skippedStepIds]);
    const step = this.steps.find((item) => item.id === stepId);
    if (!step) throw new Error("unknown_tutorial_step");
    if (!step.skippable) throw new Error("tutorial_step_not_skippable");
    if (finished.has(stepId) || !step.prerequisites.every((id) => finished.has(id))) throw new Error("tutorial_step_not_ready");
    current.skippedStepIds.push(stepId);
    this.observedFacts.delete(`${step.completion.type}\0${step.completion.key}`);
    this.progress = { ...current, observedFacts: [...this.observedFacts] };
    return this.serialize();
  }

  serialize(): TutorialProgress { return structuredClone({ ...this.progress, observedFacts: [...this.observedFacts] }); }

  /** Restores validated save progress, including committed facts awaiting step acknowledgement. */
  restoreProgress(progress: TutorialProgress): TutorialProgress {
    const restored = this.validateAgainstCatalog(progress);
    this.progress = restored;
    this.observedFacts.clear();
    for (const fact of restored.observedFacts ?? []) this.observedFacts.add(fact);
    return this.serialize();
  }

  /** Version mismatch is rejected explicitly; callers can migrate saves without silent progress loss. */
  static deserialize(value: unknown): TutorialProgress { return validateProgress(value); }

  private validateAgainstCatalog(value: TutorialProgress): TutorialProgress {
    const current = validateProgress(value);
    const knownIds = new Set(this.steps.map((step) => step.id));
    if ([...current.completedStepIds, ...current.skippedStepIds].some((id) => !knownIds.has(id))) throw new Error("unknown_tutorial_progress_step");
    return current;
  }

  private isSatisfied(step: TutorialStep): boolean {
    return this.observedFacts.has(`${step.completion.type}\0${step.completion.key}`);
  }

  private recordFact(fact: string): void {
    this.observedFacts.add(fact);
    this.progress = { ...this.progress, observedFacts: [...this.observedFacts] };
  }
}
