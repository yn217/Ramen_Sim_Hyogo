import { useCallback, useEffect, useReducer, useRef, useState, type CSSProperties, type ReactNode } from "react";
import type { PrototypeRecipe } from "../../systems/cooking/prototype/index.js";
import { FlatGauge } from "./MockControls.js";
import { initialTastingState, timingFor, tastingReducer, type TastingStageProps } from "./tasting-presentation.js";
import { SpriteStrip } from "../fx/SpriteStrip.js";
import { efxUrl } from "../fx/fx-assets.js";
import "./tasting-stamp.css";

const draftKoharuTastingPose = Object.values(import.meta.glob("../../../assets/characters/portraits/ch001/CH001_tasting_delight_pose_draft-v1.png", { eager: true, query: "?url", import: "default" })) [0] as string | undefined;
const transparentDraftKoharuTastingPose = Object.values(import.meta.glob("../../../docs/design-review/reaction-drafts/koharu-tasting-delight-s-rank-draft-v2-transparent.png", { eager: true, query: "?url", import: "default" })) [0] as string | undefined;
const draftRankSEmblem = Object.values(import.meta.glob("../../../assets/ui/effects/tasting/rank-s-emblem-draft-v1.png", { eager: true, query: "?url", import: "default" })) [0] as string | undefined;

export interface TastingGauge { axis: string; label: string; value: number; tone: "red" | "amber" | "blue" | "purple" | "green"; /** Change from the previous tasting (display only); absent on the first tasting. */ delta?: { text: string; direction: "up" | "down" | "same" } }

export interface TastingPresentationProps {
  recipe: PrototypeRecipe;
  reducedMotion: boolean;
  gauges: readonly TastingGauge[];
  portraitSrc: string;
  speakerName: string;
  /** Koharu lines by phase and the evaluation comment (all already localized by the caller). */
  /** Rank badge (Issue #76); absent while the rank config is pending BAL01. */
  rank?: { label: string; line: string; index: number; /** Development review fixture (never a real judgement). */ reviewFixture?: boolean };
  lines: { intro: string; reveal: string; result: string; comment: string; /** Trend against the previous tasting and the next-step hint. */ trend?: string; hint?: string };
  labels: { dialog: string; stage: string; skip: string; replay: string; back: string; commentTitle: string; deltaLabel?: string; /** Stamp shown when the tasting beats the previous one. */ stampImproved?: string };
  /** Trend against the previous tasting (display only); the stamp appears only for "improved". */
  trendKind?: "first" | "improved" | "same" | "worse";
  /** Renders the Pixi stage (camera, steam). Receives the contract props; Codex owns what is drawn. */
  renderStage: (props: TastingStageProps) => ReactNode;
  onBackToEdit: () => void;
}

/** Deterministic sparkle/steam particles for the result burst (no randomness, so every run looks the same). */
const FX_PARTICLES = Array.from({ length: 16 }, (_, index) => {
  const angle = (index / 16) * Math.PI * 2 + (index % 3) * 0.18;
  const radius = 230 + ((index * 37) % 5) * 22;
  return {
    key: index,
    kind: index % 3 === 0 ? "puff" : "spark",
    x: Math.round(Math.cos(angle) * radius * 1.2),
    y: Math.round(Math.sin(angle) * radius * 0.8) - (index % 2 ? 40 : 0),
    delay: `${((index * 53) % 7) * 0.015}s`,
    size: 26 + ((index * 29) % 4) * 10,
  };
});

/** One-shot decorative burst shown when the scene reaches the result phase. Pointer-events none; auto-hides after ~1.5s. */
function TastingFxBurst() {
  const [done, setDone] = useState(false);
  useEffect(() => {
    const id = window.setTimeout(() => setDone(true), 1500);
    return () => window.clearTimeout(id);
  }, []);
  if (done) return null;
  return (
    <div className="tasting-fx-burst" aria-hidden="true">
      {FX_PARTICLES.map((particle) => (
        <span
          key={particle.key}
          className={`tasting-fx-particle tasting-fx-${particle.kind}`}
          style={{ "--x": particle.x, "--y": particle.y, "--s": particle.size, "--d": particle.delay } as CSSProperties}
        />
      ))}
    </div>
  );
}

/** Mean of the gauge values (0 when there are no gauges). */
function averageOf(gauges: readonly TastingGauge[]): number {
  if (gauges.length === 0) return 0;
  return gauges.reduce((sum, gauge) => sum + gauge.value, 0) / gauges.length;
}

/** Koharu reaction mark (EFX id) for the average score. */
function reactionMarkId(average: number): string {
  if (average >= 80) return "EFX019";
  if (average >= 65) return "EFX010";
  if (average >= 50) return "EFX009";
  return "EFX006";
}

/**
 * Sprite-art effects for the tasting scene (display only, aria-hidden, pointer-events none):
 * a looping broth ripple while revealing; on the result phase a sparkle or disappointed puff over the bowl and Koharu's reaction mark.
 * Mounted per run (keyed by runId); renders nothing under reduced motion.
 */
function TastingSpriteFx({ phase, average, reducedMotion }: { phase: string; average: number; reducedMotion: boolean }) {
  // Step 1 turns on the second, slightly offset sparkle a moment after the first one starts (result phase only).
  const [sparkleStep, setSparkleStep] = useState(0);
  useEffect(() => {
    if (phase !== "result") { setSparkleStep(0); return undefined; }
    const id = window.setTimeout(() => setSparkleStep(1), 260);
    return () => window.clearTimeout(id);
  }, [phase]);
  if (reducedMotion) return null;
  if (phase === "reveal") {
    return <SpriteStrip id="FX002" loop fps={8} size="calc(var(--u) * 320)" style={{ left: "calc(var(--u) * 750)", top: "calc(var(--u) * 360)" }} className="tasting-fx-ripple" reducedMotion={false} />;
  }
  if (phase !== "result") return null;
  const markUrl = efxUrl(reactionMarkId(average));
  return (
    <>
      {average >= 65 ? (
        <>
          <SpriteStrip id="FX004" fps={12} size="calc(var(--u) * 280)" style={{ left: "calc(var(--u) * 770)", top: "calc(var(--u) * 400)" }} className="tasting-fx-sparkle" reducedMotion={false} />
          {sparkleStep >= 1 ? <SpriteStrip id="FX004" fps={12} size="calc(var(--u) * 220)" style={{ left: "calc(var(--u) * 880)", top: "calc(var(--u) * 340)" }} className="tasting-fx-sparkle tasting-fx-sparkle-late" reducedMotion={false} /> : null}
        </>
      ) : average < 50 ? (
        <SpriteStrip id="FX005" fps={12} size="calc(var(--u) * 360)" style={{ left: "calc(var(--u) * 730)", top: "calc(var(--u) * 360)" }} className="tasting-fx-puff-sprite" reducedMotion={false} />
      ) : (
        <SpriteStrip id="FX004" fps={12} size="calc(var(--u) * 200)" style={{ left: "calc(var(--u) * 810)", top: "calc(var(--u) * 440)" }} className="tasting-fx-sparkle" reducedMotion={false} />
      )}
      {markUrl ? <div className="tasting-fx-reaction" aria-hidden="true"><img src={markUrl} alt="" draggable={false} /></div> : null}
    </>
  );
}

/** Length of the exit transition (ms) before onBackToEdit is called; matches .tasting-scene.is-leaving in tasting-fx.css. */
const EXIT_MS = 300;
/** Length of the white flash on replay (ms); matches .tasting-flash in tasting-fx.css. */
const FLASH_MS = 100;

/** Decorative enter layers: warm spotlight on the bowl (x=910, y=540 of the 1920x1080 canvas) and the golden cut-in bars. Pointer-events none. */
function TastingEnterFx() {
  return (
    <>
      <div className="tasting-spot" aria-hidden="true" />
      <div className="tasting-cutin" aria-hidden="true">
        <span className="tasting-cutin-bar tasting-cutin-bar-left" />
        <span className="tasting-cutin-bar tasting-cutin-bar-right" />
      </div>
    </>
  );
}

/**
 * Full-screen reveal scene: dims the editor, shows the stage, Koharu's reaction and the six gauges one after another.
 * Holds only view state (phase, run id, how many gauges are visible); results are inputs, never recomputed here.
 */
export function TastingPresentation({ recipe, reducedMotion, gauges, rank, portraitSrc, speakerName, lines, labels, trendKind, renderStage, onBackToEdit }: TastingPresentationProps) {
  const count = gauges.length;
  const [state, dispatch] = useReducer(
    (current: ReturnType<typeof initialTastingState>, event: Parameters<typeof tastingReducer>[1]) => tastingReducer(current, event, reducedMotion, count),
    undefined,
    () => initialTastingState(reducedMotion, count),
  );
  const timing = timingFor(reducedMotion);
  const primaryRef = useRef<HTMLButtonElement>(null);

  // Phase timers. Every timer is cleared on phase change/unmount, so leaving mid-way leaves nothing running.
  useEffect(() => {
    if (state.phase === "intro") { const id = window.setTimeout(() => dispatch({ type: "introDone" }), timing.introMs); return () => window.clearTimeout(id); }
    if (state.phase === "reveal") { const id = window.setTimeout(() => dispatch({ type: "revealDone" }), timing.revealMaxMs); return () => window.clearTimeout(id); }
    return undefined;
  }, [state.phase, state.runId, timing.introMs, timing.revealMaxMs]);
  useEffect(() => {
    if (state.phase !== "result" || state.gaugesShown >= count) return undefined;
    const id = window.setTimeout(() => dispatch({ type: "gaugeTick", gaugeCount: count }), timing.gaugeStepMs);
    return () => window.clearTimeout(id);
  }, [state.phase, state.gaugesShown, count, timing.gaugeStepMs]);

  const onRevealComplete = useCallback(() => dispatch({ type: "revealDone" }), []);
  const onStageFailed = useCallback(() => dispatch({ type: "stageFailed" }), []);

  // Esc: first press skips the show, second press returns to editing. Focus moves into the dialog and is restored on close.
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    primaryRef.current?.focus();
    return () => opener?.focus?.();
  }, []);
  const replayRef = useRef<HTMLButtonElement>(null);
  const resultReady = state.phase === "result" && state.gaugesShown >= count;
  // Replay swaps Back for Skip: keep focus inside the dialog in both directions.
  // On the result, focus Replay first so a second confirm press (gamepad A) does not leave before the player has read it.
  useEffect(() => { (resultReady ? replayRef.current ?? primaryRef.current : primaryRef.current)?.focus(); }, [resultReady]);
  // Exit: back (button or Esc) plays a short scene-out, then calls onBackToEdit once. leavingRef blocks repeat presses.
  const [leaving, setLeaving] = useState(false);
  const leavingRef = useRef(false);
  const exitTimerRef = useRef<number | null>(null);
  useEffect(() => () => { if (exitTimerRef.current !== null) window.clearTimeout(exitTimerRef.current); }, []);
  const stateRef = useRef({ resultReady, onBackToEdit });
  stateRef.current = { resultReady, onBackToEdit };
  const requestBack = useCallback(() => {
    if (leavingRef.current) return;
    leavingRef.current = true;
    if (reducedMotion) { stateRef.current.onBackToEdit(); return; }
    setLeaving(true);
    exitTimerRef.current = window.setTimeout(() => { exitTimerRef.current = null; stateRef.current.onBackToEdit(); }, EXIT_MS);
  }, [reducedMotion]);
  const requestBackRef = useRef(requestBack);
  requestBackRef.current = requestBack;
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      event.stopImmediatePropagation();
      // A held Esc must not skip and then also leave on the auto-repeat.
      if (event.repeat || leavingRef.current) return;
      if (stateRef.current.resultReady) requestBackRef.current(); else dispatch({ type: "skip", gaugeCount: count });
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [count]);

  // Replay flash: a 100 ms white flash on the stage each time the run restarts (not on the first run).
  const [flashing, setFlashing] = useState(false);
  const lastRunRef = useRef(state.runId);
  useEffect(() => {
    if (state.runId === lastRunRef.current) return undefined;
    lastRunRef.current = state.runId;
    if (reducedMotion) return undefined;
    setFlashing(true);
    const id = window.setTimeout(() => setFlashing(false), FLASH_MS);
    return () => window.clearTimeout(id);
  }, [state.runId, reducedMotion]);

  const line = state.phase === "intro" ? lines.intro : state.phase === "reveal" ? lines.reveal : lines.result;
  return (
    <div className={leaving ? "tasting-scene is-leaving" : "tasting-scene"} role="dialog" aria-modal="true" aria-label={labels.dialog} data-role="tasting.scene" data-phase={state.phase} data-run={state.runId} data-stage-failed={state.stageFailed} data-reduced-motion={reducedMotion}>
      <div className="tasting-dim" aria-hidden="true" />
      {!reducedMotion ? <TastingEnterFx /> : null}
      <div className="tasting-stage" data-role="tasting.stage" aria-label={labels.stage} data-stage2={rank && state.phase === "result" ? "true" : undefined}>
        {renderStage({ recipe, phase: state.phase, reducedMotion, runId: state.runId, onRevealComplete, onStageFailed })}
      </div>
      {rank && state.phase === "result" ? <TastingReactionStage rank={rank} /> : null}
      {flashing ? <div className="tasting-flash" aria-hidden="true" /> : null}
      {state.phase === "result" && !reducedMotion ? <TastingFxBurst key={state.runId} /> : null}
      {!reducedMotion ? <TastingSpriteFx key={state.runId} phase={state.phase} average={averageOf(gauges)} reducedMotion={reducedMotion} /> : null}
      <div className="tasting-koharu" aria-hidden="true"><img src={portraitSrc} alt="" draggable={false} /></div>
      <p className="tasting-bubble" role="status" aria-live="polite" data-role="tasting.bubble"><strong>{speakerName}</strong><span key={line} className="tasting-bubble-line">{line}</span></p>
      <section className="tasting-result" data-role="tasting.result" data-visible={state.phase === "result"} aria-hidden={state.phase !== "result"}>
        {resultReady && trendKind === "improved" && labels.stampImproved ? <span className="tasting-stamp" aria-hidden="true">{labels.stampImproved}</span> : null}
        {rank ? <div className="tasting-rank" data-role="tasting.rank" data-rank={rank.label} data-rank-index={rank.index} data-visible={resultReady}><strong aria-label={rank.label}>{rank.label}</strong><span>{rank.line}</span></div> : null}
        <div className="tasting-gauges" role="group" aria-label={labels.dialog}>
          {gauges.map((gauge, index) => {
            const shown = index < state.gaugesShown;
            return <div key={gauge.axis} className="tasting-gauge" data-shown={shown} data-axis={gauge.axis}>
              <FlatGauge tone={gauge.tone} value={shown ? gauge.value / 100 : 0} label={gauge.label} valueText={shown ? String(gauge.value) : "—"} />
              {shown && gauge.delta ? <span className="tasting-delta" data-direction={gauge.delta.direction} data-role="tasting.delta" title={labels.deltaLabel} aria-label={`${labels.deltaLabel ?? ""} ${gauge.delta.text}`.trim()}>{gauge.delta.text}</span> : null}
            </div>;
          })}
        </div>
        <div className="tasting-comment" data-visible={resultReady}><h3>{labels.commentTitle}</h3><p data-role="tasting.comment">{lines.comment}</p>{lines.trend ? <p className="tasting-trend" data-role="tasting.trend">{lines.trend}</p> : null}{lines.hint ? <p className="tasting-hint" data-role="tasting.hint">{lines.hint}</p> : null}</div>
      </section>
      <div className="tasting-controls">
        {resultReady
          ? <>
              <button ref={replayRef} type="button" className="secondary-button" data-role="tasting.replay" disabled={leaving} onClick={() => { if (!leavingRef.current) dispatch({ type: "replay" }); }}>{labels.replay}</button>
              <button ref={primaryRef} type="button" className="primary-button" data-role="tasting.back" onClick={() => requestBack()}>{labels.back}</button>
            </>
          : <button ref={primaryRef} type="button" className="secondary-button" data-role="tasting.skip" onClick={() => dispatch({ type: "skip", gaugeCount: count })}>{labels.skip}</button>}
      </div>
    </div>
  );
}

/**
 * Tasting Stage 2 (#92-C / #95): the player's dish leaves the stage and Koharu's reaction takes over with a large rank.
 * The reaction art must contain no food; until the #95 CGs exist this renders an anonymous layout rough per tier, labelled as
 * such. Tiers: 0 = SSS (highest emotion), 1 = S, 2 = A, 3+ = low. Display only; shown only when a rank exists.
 * `sRankFx=transparent-draft|emblem-draft` are DEV-only review paths for draft reaction assets; they are never production asset switches.
 */
function TastingReactionStage({ rank }: { rank: { label: string; line: string; index: number; reviewFixture?: boolean } }) {
  const tier = rank.index <= 0 ? "sss" : rank.index === 1 ? "s" : rank.index === 2 ? "a" : "low";
  const reviewFx = import.meta.env.DEV && typeof window !== "undefined" ? new URLSearchParams(window.location.search).get("sRankFx") : null;
  const draftCelebrationFx = reviewFx === "draft" || reviewFx === "transparent-draft";
  const draftPose = reviewFx === "transparent-draft" ? transparentDraftKoharuTastingPose : draftKoharuTastingPose;
  const emblemDraft = reviewFx === "emblem-draft" && rank.index === 1;
  return (
    <div className="tasting-stage2" data-role="tasting.stage2" data-tier={tier} aria-label={rank.label} role="img">
      {draftCelebrationFx && rank.index <= 1 ? <img className="tasting-stage2__draft-fx" src="/assets/ui/effects/tasting/s-rank-celebration-effect-draft-v1.png" alt="" aria-hidden="true" draggable={false} /> : null}
      {emblemDraft && draftRankSEmblem ? <img className="tasting-stage2__rank-emblem-draft" src={draftRankSEmblem} alt="" aria-hidden="true" draggable={false} /> : null}
      <div className="tasting-stage2__light" aria-hidden="true" />
      {draftCelebrationFx && draftPose ? <img className="tasting-stage2__koharu-draft" src={draftPose} alt="" aria-hidden="true" draggable={false} /> : <div className="tasting-stage2__rough" aria-hidden="true"><i className="t2-body" /><i className="t2-head" /><i className="t2-arm t2-arm--l" /><i className="t2-arm t2-arm--r" /><i className="t2-fx" /></div>}
      <strong className="tasting-stage2__rank" aria-hidden="true">{rank.label}</strong>
      <span className="tasting-stage2__badge" aria-hidden="true">{rank.reviewFixture ? "REVIEW FIXTURE · " : ""}構図ラフ（仮） / layout rough</span>
    </div>
  );
}

