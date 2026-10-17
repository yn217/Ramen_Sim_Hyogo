import type { PrototypeRecipe } from "../../systems/cooking/prototype/index.js";

/**
 * Tasting presentation (Issue #50): the display-only "reveal the finished bowl" scene shown after a tasting was committed.
 *
 * Boundary: this module and TastingPresentation.tsx (Claude) own the lifecycle, the result window, the staged gauges and the
 * controls. The stage (Pixi camera, zoom/pan, steam, bowl drawing) is rendered by whatever component the caller passes as
 * `renderStage` and follows the `TastingStageProps` contract below (Codex). Nothing here changes the recipe, the evaluation,
 * the inventory or the tasting history: skipping, replaying or leaving mid-way is purely a view concern.
 */

/** The three presentation phases; "editing" is the absence of a presentation (the editor is shown). */
export type TastingPresentationPhase = "intro" | "reveal" | "result";

/** Contract between the presentation shell (Claude) and the Pixi stage (Codex). */
export interface TastingStageProps {
  /** Read-only snapshot of the tasted recipe. The stage must not mutate it nor write placements back. */
  recipe: PrototypeRecipe;
  phase: TastingPresentationPhase;
  /** Skip camera motion / steam animation and show the settled still frame. */
  reducedMotion: boolean;
  /** Increases by one on every (re)play so the stage can restart its camera and steam from the beginning. */
  runId: number;
  /** Call once when the camera move has settled (any time during "reveal"). Extra calls are ignored. */
  onRevealComplete: () => void;
  /** Call when the dish assets could not be loaded; the shell then shows the still result without waiting. */
  onStageFailed?: () => void;
}

export interface TastingTiming {
  introMs: number;
  /** Upper bound for the reveal phase when the stage never reports completion (not implemented yet / failed). */
  revealMaxMs: number;
  /** Delay between two gauges appearing in the result phase. */
  gaugeStepMs: number;
}

export const TASTING_TIMING: TastingTiming = { introMs: 350, revealMaxMs: 2400, gaugeStepMs: 260 };
/** With reduced motion nothing waits: the still frame and every gauge are shown at once. */
export const TASTING_TIMING_REDUCED: TastingTiming = { introMs: 0, revealMaxMs: 0, gaugeStepMs: 0 };

export const timingFor = (reducedMotion: boolean): TastingTiming => (reducedMotion ? TASTING_TIMING_REDUCED : TASTING_TIMING);

export interface TastingPresentationState {
  phase: TastingPresentationPhase;
  runId: number;
  /** How many of the six gauges are visible (0..gaugeCount). Only grows during "result"; reset on replay. */
  gaugesShown: number;
  stageFailed: boolean;
}

export type TastingPresentationEvent =
  | { type: "introDone" }
  | { type: "revealDone" }
  | { type: "stageFailed" }
  | { type: "gaugeTick"; gaugeCount: number }
  | { type: "skip"; gaugeCount: number }
  | { type: "replay" };

export const initialTastingState = (reducedMotion: boolean, gaugeCount: number): TastingPresentationState =>
  reducedMotion
    ? { phase: "result", runId: 1, gaugesShown: gaugeCount, stageFailed: false }
    : { phase: "intro", runId: 1, gaugesShown: 0, stageFailed: false };

/** Pure transition table. Every event is idempotent for the phases it does not apply to (double clicks, late stage callbacks). */
export function tastingReducer(state: TastingPresentationState, event: TastingPresentationEvent, reducedMotion: boolean, gaugeCount: number): TastingPresentationState {
  switch (event.type) {
    case "introDone":
      return state.phase === "intro" ? { ...state, phase: "reveal" } : state;
    case "revealDone":
      return state.phase === "reveal" ? { ...state, phase: "result" } : state;
    case "stageFailed":
      // The stage cannot show anything: go straight to the still result (state stays valid, nothing is lost).
      return state.stageFailed && state.phase === "result" ? state : { ...state, stageFailed: true, phase: "result" };
    case "gaugeTick":
      return state.phase === "result" && state.gaugesShown < event.gaugeCount ? { ...state, gaugesShown: state.gaugesShown + 1 } : state;
    case "skip":
      return state.phase === "result" && state.gaugesShown >= event.gaugeCount ? state : { ...state, phase: "result", gaugesShown: event.gaugeCount };
    case "replay":
      return { ...initialTastingState(reducedMotion, gaugeCount), runId: state.runId + 1, stageFailed: false };
  }
}
