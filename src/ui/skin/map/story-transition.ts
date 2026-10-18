/**
 * Story event transition state (Issue #41): idle -> preloading -> covering -> scene-switch -> revealing -> interactive.
 * View state only. The conversation, its completion and the reward belong to the dialogue overlay / StoryMapSession and are
 * never triggered, delayed or skipped by anything in here.
 */
export type TransitionPhase = "idle" | "preloading" | "covering" | "scene-switch" | "revealing" | "interactive";

export interface TransitionState { phase: TransitionPhase; runId: number }
export type TransitionEvent =
  | { type: "start"; runId: number }
  | { type: "preloaded"; runId: number }
  | { type: "coverDone"; runId: number; hasCard: boolean }
  | { type: "cardDone"; runId: number }
  | { type: "revealDone"; runId: number }
  | { type: "skip"; runId: number }
  | { type: "cancel" };

export const IDLE: TransitionState = { phase: "idle", runId: 0 };

/** Pure transition table. Events carrying a stale runId (an old event's timer or async preload) are ignored. */
export function transitionReducer(state: TransitionState, event: TransitionEvent): TransitionState {
  if (event.type === "cancel") return { phase: "idle", runId: state.runId };
  if (event.type === "start") return { phase: "preloading", runId: event.runId };
  if (event.runId !== state.runId) return state;
  switch (event.type) {
    case "preloaded": return state.phase === "preloading" ? { ...state, phase: "covering" } : state;
    case "coverDone": return state.phase === "covering" ? { ...state, phase: event.hasCard ? "scene-switch" : "revealing" } : state;
    case "cardDone": return state.phase === "scene-switch" ? { ...state, phase: "revealing" } : state;
    case "revealDone": return state.phase === "revealing" ? { ...state, phase: "interactive" } : state;
    case "skip": return state.phase === "idle" || state.phase === "interactive" ? state : { ...state, phase: "interactive" };
  }
}

/** The conversation is mounted (and accepts input) only in "interactive"; every earlier phase is covered by the input guard. */
export const acceptsConversationInput = (phase: TransitionPhase): boolean => phase === "interactive";
