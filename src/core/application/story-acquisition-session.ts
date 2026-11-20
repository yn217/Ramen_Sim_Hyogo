import type { GameSession } from "./game-session.js";
import type { EventContext, GameEvent } from "../../systems/events/event-engine.js";
import {
  applyInput, cancelSession, completeSession, createSession, startSession,
  type MiniGameContext, type MiniGameDefinition, type MiniGameInput,
  type MiniGameResult, type MiniGameSession, type Outcome, type RewardPolicy,
} from "../../systems/minigames/domain.js";

export interface StoryAcquisitionConfig<S> {
  definition: MiniGameDefinition<S>;
  context: MiniGameContext;
  event: GameEvent;
  occurrenceId: string;
  slotId: string;
  eventContext?: EventContext;
  rewardPolicy: RewardPolicy;
}

export type AcquisitionPhase = "idle" | "playing" | "failed" | "cancelled" | "completed" | "committed";

/** Owns one acquisition attempt at a time. UI cannot submit a fabricated success result.
 * Content, score rules and initial stock are injected, never guessed here.
 * Only commit() touches Story, via the existing atomic GameSession transaction.
 */
export class StoryAcquisitionSession<S> {
  private phase: AcquisitionPhase = "idle";
  private current: MiniGameSession<S> | undefined;
  private result: MiniGameResult | undefined;
  private transactionId: string | undefined;
  private readonly usedSessionIds = new Set<string>();
  private readonly config: StoryAcquisitionConfig<S>;

  constructor(private readonly game: Pick<GameSession, "commitStoryAcquisition">, config: StoryAcquisitionConfig<S>) {
    if (!config.slotId.trim() || !config.occurrenceId.trim()) throw new Error("invalid_acquisition_context");
    if (config.event.id !== config.context.eventId || !(config.event.rewards ?? []).some((reward) =>
      reward.kind === "unlockIngredient" && reward.id === config.context.ingredientId)) {
      throw new Error("acquisition_event_missing_unlock_reward");
    }
    const eventContext: EventContext = config.eventContext?.gameDay === undefined ? {} : { gameDay: config.eventContext.gameDay };
    for (const key of ["completedEventIds", "completedDialogues", "completedObjectives", "completedRecipeExperiments", "completedContestEntries"] as const) {
      const ids = config.eventContext?.[key];
      if (ids) eventContext[key] = [...ids];
    }
    this.config = { ...config, definition: { ...config.definition, inputKinds: [...config.definition.inputKinds] },
      context: { ...config.context }, event: structuredClone(config.event), eventContext };
  }

  get snapshot(): { phase: AcquisitionPhase; session?: MiniGameSession<S>; result?: MiniGameResult } {
    return structuredClone({ phase: this.phase, ...(this.current ? { session: this.current } : {}),
      ...(this.result ? { result: this.result } : {}) });
  }

  start(sessionId: string): Outcome<MiniGameSession<S>> {
    if (this.phase !== "idle") return { ok: false, code: "invalid_status" };
    return this.beginAttempt(sessionId);
  }

  retry(sessionId: string): Outcome<MiniGameSession<S>> {
    if (this.phase !== "failed" && this.phase !== "cancelled") return { ok: false, code: "invalid_status" };
    return this.beginAttempt(sessionId);
  }

  submit(input: MiniGameInput): Outcome<MiniGameSession<S>> {
    if (this.phase !== "playing" || !this.current) return { ok: false, code: "invalid_status" };
    const next = applyInput(this.config.definition, structuredClone(this.current), input);
    if (!next.ok) return next;
    this.current = structuredClone(next.value);
    return { ok: true, value: structuredClone(this.current) };
  }

  finish(): Outcome<MiniGameResult> {
    if (this.phase !== "playing" || !this.current) return { ok: false, code: "invalid_status" };
    const completed = completeSession(this.config.definition, structuredClone(this.current));
    if (!completed.ok) {
      if (completed.code === "not_complete") {
        const failed = cancelSession(this.current);
        if (failed.ok) {
          this.current = structuredClone(failed.value.session);
          this.result = structuredClone(failed.value.result);
        }
        this.phase = "failed";
      }
      return completed;
    }
    this.current = structuredClone(completed.value.session);
    this.result = structuredClone(completed.value.result);
    this.phase = "completed";
    return { ok: true, value: structuredClone(this.result) };
  }

  cancel(): Outcome<MiniGameResult> {
    if (this.phase === "failed" && this.result) {
      this.phase = "cancelled";
      return { ok: true, value: structuredClone(this.result) };
    }
    if ((this.phase !== "playing" && this.phase !== "failed") || !this.current) return { ok: false, code: "invalid_status" };
    const cancelled = cancelSession(this.current);
    if (!cancelled.ok) return cancelled;
    this.current = structuredClone(cancelled.value.session);
    this.result = structuredClone(cancelled.value.result);
    this.phase = "cancelled";
    return { ok: true, value: structuredClone(this.result) };
  }

  commit(transactionId: string): { ok: true; code: "applied" | "already_applied" } | { ok: false; reason: string } {
    if ((this.phase !== "completed" && this.phase !== "committed") || !this.current || !this.result) {
      return { ok: false, reason: "not_completed_result" };
    }
    if (this.transactionId !== undefined && transactionId !== this.transactionId) return { ok: false, reason: "transaction_conflict" };
    const committed = this.game.commitStoryAcquisition({
      transactionId, slotId: this.config.slotId, definition: this.config.definition,
      session: structuredClone(this.current), result: structuredClone(this.result),
      expected: { ...this.config.context, gameId: this.config.definition.gameId },
      event: this.config.event, occurrenceId: this.config.occurrenceId,
      ...(this.config.eventContext ? { eventContext: this.config.eventContext } : {}), rewardPolicy: this.config.rewardPolicy,
    });
    if (committed.ok) {
      this.phase = "committed";
      this.transactionId = transactionId;
    }
    return committed;
  }

  private beginAttempt(sessionId: string): Outcome<MiniGameSession<S>> {
    if (this.usedSessionIds.has(sessionId)) return { ok: false, code: "invalid_session_id" };
    const created = createSession(this.config.definition, sessionId, this.config.context);
    if (!created.ok) return created;
    const started = startSession(created.value);
    if (!started.ok) return started;
    this.current = structuredClone(started.value);
    this.result = undefined;
    this.transactionId = undefined;
    this.phase = "playing";
    this.usedSessionIds.add(sessionId);
    return { ok: true, value: structuredClone(this.current) };
  }
}
