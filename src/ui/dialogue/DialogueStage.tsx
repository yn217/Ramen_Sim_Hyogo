/**
 * DEV PREVIEW ONLY. Dialogue stage served by Vite at /dialogue-preview.html.
 * Not a shipping screen and not wired into the game entry.
 *
 * State ownership:
 * - DialogueRunner (inside DialoguePreviewSession) is the only holder of the conversation position.
 *   React reads it on every render through session.view(); no copy is kept in React state.
 * - PortraitController and EmotionEffectController hold presentation state derived from the runner's
 *   current line. Effects are cancelled on every line change, so an animation never changes the runner.
 * - EffectStatusStore only records what the effect controller reported, for the dev panel.
 *
 * Rights: portraits are neutral placeholder shapes (RIGHTS-PENDING). No image or audio is loaded.
 * Effect frames are not shipped either; the effect layer draws a CSS mark, and the static fallback
 * frame is a placeholder index 0 that has not been reviewed.
 */
import { useEffect, useState, useSyncExternalStore, type CSSProperties, type JSX } from "react";
import { DialogueRunner, type DialogueDefinition, type DialogueNode, type DialogueView } from "../../systems/dialogue/DialogueRunner.js";
import {
  EmotionEffectController,
  type AnimationHandle,
  type EmotionEffectAsset,
  type EmotionEffectAssetPort,
  type EmotionEffectPresentation,
  type EmotionEffectSurface,
} from "../../systems/dialogue/effects/emotion-effect-controller.js";
import type { AnchorViewport, EmotionAnchor, LocalAnchorMap } from "../../systems/animation/anchors/anchor-resolver.js";
import { PortraitCatalog, type StoryCharactersData, type VoiceCastingData } from "./portraits/portrait-catalog.js";
import { PortraitController, defaultPortraitFrames, type PortraitSlot } from "./portraits/portrait-controller.js";
import { DialogPanel, type DialogChoice, type DialogLine } from "../shared/index.js";
import { GameViewport } from "../layout/game-viewport.js";
import { createTranslator, type Dictionary, type Translate, type UiLocale } from "../shop/use-translate.js";
import dialoguesJson from "../../../data/dialogues/story-dialogues.json" with { type: "json" };
import storyCharactersJson from "../../../data/dialogues/story-characters.json" with { type: "json" };
import castingJson from "../../../data/voices/casting.json" with { type: "json" };
import effectsManifestJson from "../../../data/assets/expression-effects-manifest.json" with { type: "json" };
import storyJa from "../../../locales/ja/story.json" with { type: "json" };
import storyEn from "../../../locales/en/story.json" with { type: "json" };
import sharedUiJa from "../../../locales/ja/shared-ui.json" with { type: "json" };
import sharedUiEn from "../../../locales/en/shared-ui.json" with { type: "json" };
import uiJa from "../../../locales/ja/ui.json" with { type: "json" };
import uiEn from "../../../locales/en/ui.json" with { type: "json" };
import { DIALOGUE_PREVIEW_STRINGS } from "./preview-strings.js";

export const DIALOGUE_PREVIEW_DICTIONARIES: Readonly<Record<UiLocale, Dictionary>> = {
  ja: { ...storyJa, ...sharedUiJa, ...uiJa, ...DIALOGUE_PREVIEW_STRINGS.ja },
  en: { ...storyEn, ...sharedUiEn, ...uiEn, ...DIALOGUE_PREVIEW_STRINGS.en },
};

export function createPreviewTranslate(locale: UiLocale): Translate {
  return createTranslator(locale, DIALOGUE_PREVIEW_DICTIONARIES);
}

const LOGICAL_WIDTH = 1920;
const LOGICAL_HEIGHT = 1080;
const TOP_BAR_HEIGHT = 48;
const VIEWPORT = new GameViewport({ logicalWidth: LOGICAL_WIDTH, logicalHeight: LOGICAL_HEIGHT });

/** Normalized markers inside a placeholder portrait box. Authored by hand for the placeholder only. */
const PLACEHOLDER_ANCHORS: LocalAnchorMap = {
  head_top: { x: 0.5, y: 0.06 },
  around_head: { x: 0.5, y: 0.16 },
  temple_left: { x: 0.36, y: 0.16 },
  temple_right: { x: 0.64, y: 0.16 },
  eye_left: { x: 0.4, y: 0.2 },
  eye_right: { x: 0.6, y: 0.2 },
  shoulder_right: { x: 0.82, y: 0.34 },
  dish_top: { x: 0.5, y: 0.04 },
};

const ANCHOR_TYPES: ReadonlySet<string> = new Set(["head_top", "temple_left", "temple_right", "eye_corners", "around_head", "shoulder_right", "dish_top"]);

interface ManifestEffect {
  readonly id: string;
  readonly animation?: { readonly playback: "play_once" | "loop"; readonly duration_seconds: number; readonly frame_count: number; readonly frame_rate: number };
  readonly attachment?: { readonly anchor_type?: string };
}

/** Timing and anchor come from the reviewed metadata. The fallback frame is a placeholder (see the dev panel). */
const EFFECT_ASSETS: ReadonlyMap<string, EmotionEffectAsset> = new Map(
  (effectsManifestJson.assets as readonly ManifestEffect[])
    .filter((asset) => asset.animation !== undefined)
    .map((asset) => {
      const anim = asset.animation!;
      const anchorType = asset.attachment?.anchor_type ?? "head_top";
      const anchor = (ANCHOR_TYPES.has(anchorType) ? anchorType : "head_top") as EmotionAnchor;
      const entry: [string, EmotionEffectAsset] = [asset.id, {
        sequence: {
          frameCount: anim.frame_count,
          frameRate: anim.frame_rate,
          durationSeconds: anim.duration_seconds,
          playback: anim.playback,
        },
        anchor,
        staticFallbackFrame: 0,
      }];
      return entry;
    }),
);

const EFFECT_ASSET_PORT: EmotionEffectAssetPort = {
  async load(assetId: string): Promise<EmotionEffectAsset> {
    const asset = EFFECT_ASSETS.get(assetId);
    if (!asset) throw new Error(`unknown_effect_asset:${assetId}`);
    return asset;
  },
};

export const PREVIEW_CLOCK = {
  nowSeconds: (): number => (typeof performance !== "undefined" ? performance.now() : Date.now()) / 1000,
};

export function createPreviewCatalog(): PortraitCatalog {
  return PortraitCatalog.fromData(storyCharactersJson as unknown as StoryCharactersData, castingJson as unknown as VoiceCastingData);
}

export const PREVIEW_DIALOGUES: readonly DialogueDefinition[] =
  (dialoguesJson as unknown as { readonly dialogues: readonly DialogueDefinition[] }).dialogues;

// ---- Effect status (presentation record only) -----------------------------------------------

export type EffectStatus = "playing" | "finished" | "replaced" | "skipped" | "advanced" | "left";
export type EffectStopReason = Exclude<EffectStatus, "playing" | "finished">;

export interface EffectRow {
  readonly id: number;
  readonly assetId: string;
  readonly targetId: string;
  readonly lineId: string;
  readonly playback: "play_once" | "loop";
  readonly status: EffectStatus;
  readonly frameIndex: number;
  readonly frameCount: number;
  readonly position: { readonly x: number; readonly y: number } | null;
}

export interface EffectPanelSnapshot {
  /** Newest first. */
  readonly rows: readonly EffectRow[];
  readonly fired: number;
  readonly replaced: number;
  readonly stopped: number;
  readonly errors: readonly string[];
  readonly reducedMotion: boolean;
}

interface Entry {
  id: number;
  assetId: string;
  targetId: string;
  lineId: string;
  playback: "play_once" | "loop";
  status: EffectStatus;
  frameIndex: number;
  frameCount: number;
  position: { x: number; y: number } | null;
  presentation: EmotionEffectPresentation | null;
}

const VISIBLE: ReadonlySet<EffectStatus> = new Set<EffectStatus>(["playing", "finished"]);
const MAX_ENTRIES = 40;
const MAX_ERRORS = 5;

/**
 * Surface for EmotionEffectController. It records what was presented and how it ended, so the dev panel can
 * show it. It never feeds back into the conversation.
 */
export class EffectStatusStore implements EmotionEffectSurface {
  private nextId = 1;
  private entries: Entry[] = [];
  private errors: string[] = [];
  private reducedMotion: boolean;
  private stopReason: EffectStopReason | null = null;
  private fired = 0;
  private replaced = 0;
  private stopped = 0;
  private snapshot: EffectPanelSnapshot;
  private readonly listeners = new Set<() => void>();

  constructor(reducedMotion = false) {
    this.reducedMotion = reducedMotion;
    this.snapshot = this.build();
  }

  readonly subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => { this.listeners.delete(listener); };
  };

  readonly getSnapshot = (): EffectPanelSnapshot => this.snapshot;

  present(presentation: EmotionEffectPresentation): AnimationHandle {
    const request = presentation.request;
    const asset = EFFECT_ASSETS.get(request.assetId);
    const entry: Entry = {
      id: this.nextId++,
      assetId: request.assetId,
      targetId: request.targetId,
      lineId: request.lineId ?? "",
      playback: request.playback ?? asset?.sequence.playback ?? "play_once",
      status: "playing",
      frameIndex: 0,
      frameCount: asset?.sequence.frameCount ?? 0,
      position: null,
      presentation,
    };
    this.entries.push(entry);
    this.fired += 1;
    this.trim();
    this.emit();
    return {
      stop: () => this.stopEntry(entry),
      isRunning: () => entry.status === "playing",
    };
  }

  /** Runs `act` so that any effect stopped by the controller during it is recorded with `reason`. */
  withStopReason(reason: EffectStopReason, act: () => void): void {
    this.stopReason = reason;
    try { act(); } finally { this.stopReason = null; }
  }

  setReducedMotion(enabled: boolean): void {
    this.reducedMotion = enabled;
    this.emit();
  }

  noteError(message: string): void {
    this.errors = [message, ...this.errors].slice(0, MAX_ERRORS);
    this.emit();
  }

  /** Advances the recorded frames from the sequence players. Called from requestAnimationFrame in the browser. */
  tick(nowSeconds: number): void {
    let changed = false;
    for (const entry of this.entries) {
      const presentation = entry.presentation;
      if (!presentation || !VISIBLE.has(entry.status)) continue;
      const sample = presentation.player.sample(nowSeconds);
      if (sample) {
        if (sample.frameIndex !== entry.frameIndex) { entry.frameIndex = sample.frameIndex; changed = true; }
        if (entry.status === "playing" && sample.completed && entry.playback === "play_once" && !this.reducedMotion) {
          entry.status = "finished";
          changed = true;
        }
      }
      const anchor = presentation.resolveAnchor();
      const position = anchor === null ? null
        : "left" in anchor ? { x: (anchor.left.x + anchor.right.x) / 2, y: (anchor.left.y + anchor.right.y) / 2 }
        : { x: anchor.x, y: anchor.y };
      if (!samePosition(position, entry.position)) { entry.position = position; changed = true; }
    }
    if (changed) this.emit();
  }

  private stopEntry(entry: Entry): void {
    if (!VISIBLE.has(entry.status)) return;
    const reason: EffectStopReason = this.stopReason ?? "replaced";
    entry.status = reason;
    entry.presentation = null;
    entry.position = null;
    if (reason === "replaced") this.replaced += 1;
    else this.stopped += 1;
    this.emit();
  }

  private trim(): void {
    if (this.entries.length <= MAX_ENTRIES) return;
    const keep = this.entries.filter((entry) => VISIBLE.has(entry.status));
    const finished = this.entries.filter((entry) => !VISIBLE.has(entry.status));
    this.entries = [...finished.slice(-(MAX_ENTRIES - keep.length)), ...keep];
  }

  private build(): EffectPanelSnapshot {
    return {
      rows: this.entries.slice().reverse().map((entry) => ({
        id: entry.id,
        assetId: entry.assetId,
        targetId: entry.targetId,
        lineId: entry.lineId,
        playback: entry.playback,
        status: entry.status,
        frameIndex: entry.frameIndex,
        frameCount: entry.frameCount,
        position: entry.position === null ? null : { x: entry.position.x, y: entry.position.y },
      })),
      fired: this.fired,
      replaced: this.replaced,
      stopped: this.stopped,
      errors: [...this.errors],
      reducedMotion: this.reducedMotion,
    };
  }

  private emit(): void {
    this.snapshot = this.build();
    for (const listener of this.listeners) listener();
  }
}

function samePosition(a: { x: number; y: number } | null, b: { x: number; y: number } | null): boolean {
  if (a === null || b === null) return a === b;
  return a.x === b.x && a.y === b.y;
}

// ---- Session: one run of one event -------------------------------------------------------------

let sessionCounter = 0;

/** Neutral speaker side: Koharu on the left, every other speaker on the right. */
function sideFor(speakerId: string): "left" | "right" {
  return speakerId === "koharu" ? "left" : "right";
}

/** The line that asks the question for a choice node (the node whose `next` is the choice). Static lookup, not state. */
function questionLineFor(dialogue: DialogueDefinition, choiceNodeId: string): Extract<DialogueNode, { type: "line" }> | undefined {
  for (const node of dialogue.nodes) {
    if (node.type === "line" && node.next === choiceNodeId) return node;
  }
  return undefined;
}

export class DialoguePreviewSession {
  readonly dialogue: DialogueDefinition;
  private readonly runner: DialogueRunner;
  private readonly portraits: PortraitController;
  private readonly effects: EmotionEffectController;
  private readonly store: EffectStatusStore;
  private readonly sessionId: string;
  private readonly listeners = new Set<() => void>();
  private version = 0;
  private visit = 0;
  private disposed = false;

  constructor(dialogue: DialogueDefinition, store: EffectStatusStore, catalog: PortraitCatalog, reducedMotion: boolean) {
    this.dialogue = dialogue;
    this.store = store;
    this.runner = new DialogueRunner(dialogue);
    this.portraits = new PortraitController({
      catalog,
      frames: defaultPortraitFrames(LOGICAL_WIDTH, LOGICAL_HEIGHT),
      localAnchors: () => PLACEHOLDER_ANCHORS,
    });
    this.effects = new EmotionEffectController({
      assets: EFFECT_ASSET_PORT,
      anchors: { current: (targetId) => this.anchorFor(targetId) },
      surface: store,
      clock: PREVIEW_CLOCK,
      reducedMotion,
    });
    this.sessionId = `${dialogue.id}#${++sessionCounter}`;
    this.enterCurrent();
  }

  readonly subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => { this.listeners.delete(listener); };
  };

  readonly getVersion = (): number => this.version;

  view(): DialogueView | null { return this.runner.current(); }

  slots(): readonly PortraitSlot[] { return this.portraits.slots(); }

  /** The line shown above the choices. Choice nodes have no text of their own. */
  choiceQuestion(view: Extract<DialogueView, { type: "choice" }>): DialogLine | null {
    const question = questionLineFor(this.dialogue, view.nodeId);
    if (!question) return null;
    return { lineId: view.nodeId, speakerKey: `story.character.${question.speakerId}`, textKey: question.textKey };
  }

  advance(): void { this.transition("advanced", () => this.runner.advance()); }

  skip(): void { this.transition("skipped", () => this.runner.skip()); }

  choose(optionId: string): void { this.transition("advanced", () => this.runner.choose(optionId)); }

  setReducedMotion(enabled: boolean): void {
    try {
      this.effects.setReducedMotion(enabled);
    } catch (error) {
      this.store.noteError(error instanceof Error ? error.message : String(error));
    }
    this.store.setReducedMotion(enabled);
  }

  /** Stops every effect of this run. The runner is left as it is. */
  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.store.withStopReason("left", () => this.effects.cancelSession(this.sessionId));
    this.portraits.hideAll();
    this.emit();
  }

  private transition(reason: EffectStopReason, act: () => void): void {
    if (this.disposed) return;
    const before = this.runner.current();
    if (!before) return;
    act();
    const after = this.runner.current();
    if (after !== null && after.nodeId === before.nodeId) return;
    this.store.withStopReason(reason, () => this.effects.cancelSession(this.sessionId));
    this.enterCurrent();
    this.emit();
  }

  private enterCurrent(): void {
    const view = this.runner.current();
    if (view === null) {
      this.portraits.hideAll();
      return;
    }
    this.visit += 1;
    if (view.type !== "line") return;
    this.portraits.speak(view.speakerId, sideFor(view.speakerId), view.expressionId);
    if (view.effectId === undefined) return;
    this.effects
      .play({
        assetId: view.effectId,
        targetId: view.speakerId,
        sessionId: this.sessionId,
        lineId: `${view.nodeId}@${this.visit}`,
        priority: 1,
        kind: "primary",
      })
      .catch((error: unknown) => {
        this.store.noteError(error instanceof Error ? error.message : String(error));
      });
  }

  private anchorFor(targetId: string): { viewport: AnchorViewport; localAnchors: LocalAnchorMap } | null {
    const slot = this.portraits.slot(targetId);
    if (!slot) return null;
    return {
      viewport: { x: slot.frame.x, y: slot.frame.y, width: slot.frame.width, height: slot.frame.height, mirrored: slot.mirrored },
      localAnchors: PLACEHOLDER_ANCHORS,
    };
  }

  private emit(): void {
    this.version += 1;
    for (const listener of this.listeners) listener();
  }
}

// ---- Views ------------------------------------------------------------------------------------

const SPEAKER_SHAPE: Readonly<Record<string, string>> = {
  koharu: "round",
  zunko: "square",
  one: "diamond",
  akari: "tall",
  kiritan: "wide",
  yukari: "triangle",
};

const EFFECT_GLYPH: Readonly<Record<string, string>> = {
  EFX001: "?",
  EFX002: "!",
  EFX003: "?!",
  EFX004: "*",
  EFX009: "+",
  EFX010: "♥",
};

const DROP_EFFECTS: ReadonlySet<string> = new Set(["EFX005", "EFX007"]);

function PlaceholderPortrait({ slot, t }: { readonly slot: PortraitSlot; readonly t: Translate }): JSX.Element {
  const style: CSSProperties = {
    left: slot.frame.x,
    top: slot.frame.y,
    width: slot.frame.width,
    height: slot.frame.height,
  };
  const shape = SPEAKER_SHAPE[slot.characterId] ?? "square";
  return (
    <div
      className={`dlg-portrait dlg-portrait--${slot.side}${slot.speaking ? " is-speaking" : ""}`}
      style={style}
      data-character-id={slot.characterId}
      data-portrait-id={slot.portraitId}
      data-expression-id={slot.expressionId}
      data-speaking={slot.speaking ? "true" : "false"}
    >
      <div className={`dlg-shape dlg-shape--${shape}`} aria-hidden="true" />
      <p className="dlg-portrait__name">{t(`story.character.${slot.characterId}`)}</p>
      <p className="dlg-portrait__tag">{t("preview.placeholder_label")} / {t("preview.expression", { id: slot.expressionId })}</p>
    </div>
  );
}

function EffectLayer({ rows }: { readonly rows: readonly EffectRow[] }): JSX.Element {
  return (
    <div className="dlg-layer dlg-fx-layer" aria-hidden="true">
      {rows.map((row) => {
        if (row.position === null) return null;
        const drop = DROP_EFFECTS.has(row.assetId);
        return (
          <div
            key={row.id}
            className={`dlg-fx${drop ? " dlg-fx--drop" : ""}`}
            style={{ left: row.position.x, top: row.position.y }}
            data-asset-id={row.assetId}
            data-status={row.status}
            data-frame={row.frameIndex}
          >
            {drop ? null : <span>{EFFECT_GLYPH[row.assetId] ?? "•"}</span>}
          </div>
        );
      })}
    </div>
  );
}

export interface DialogueStageProps {
  readonly session: DialoguePreviewSession;
  readonly store: EffectStatusStore;
  readonly t: Translate;
  readonly reducedMotion: boolean;
  readonly events: readonly string[];
  readonly eventId: string;
  readonly locale: UiLocale;
  readonly onSelectEvent: (eventId: string) => void;
  readonly onSelectLocale: (locale: UiLocale) => void;
  readonly onToggleReducedMotion: (enabled: boolean) => void;
  readonly onRestart: () => void;
}

function readWindowSize(): { width: number; height: number } {
  if (typeof window === "undefined") return { width: 1280, height: 720 };
  return { width: window.innerWidth, height: window.innerHeight };
}

function useWindowSize(): { width: number; height: number } {
  const [size, setSize] = useState(readWindowSize);
  useEffect(() => {
    const onResize = (): void => setSize(readWindowSize());
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);
  return size;
}

export function DialogueStage(props: DialogueStageProps): JSX.Element {
  const { session, store, t } = props;
  // The runner is the only holder of the position. Re-render when the session reports a change, then read it back.
  useSyncExternalStore(session.subscribe, session.getVersion, session.getVersion);
  const current = session.view();
  const snapshot = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);
  const windowSize = useWindowSize();

  useEffect(() => {
    let frame = 0;
    const loop = (): void => {
      store.tick(PREVIEW_CLOCK.nowSeconds());
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frame);
  }, [store]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent): void => {
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
      const target = event.target instanceof HTMLElement ? event.target : null;
      if (target !== null && target.closest("select, input, textarea")) return;
      if (event.key === "Escape") {
        event.preventDefault();
        session.skip();
        return;
      }
      if (event.key === "Enter" || event.key === " ") {
        if (event.repeat) return;
        // Focused buttons already activate natively; advancing here as well would move two lines.
        if (target !== null && target.closest("button, a, [role=button]")) return;
        if (session.view()?.type !== "line") return;
        event.preventDefault();
        session.advance();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [session]);

  const layout = VIEWPORT.layout({ width: windowSize.width, height: Math.max(0, windowSize.height - TOP_BAR_HEIGHT) });
  const stageStyle: CSSProperties = {
    left: layout.contentRect.left,
    top: TOP_BAR_HEIGHT + layout.contentRect.top,
    width: LOGICAL_WIDTH,
    height: LOGICAL_HEIGHT,
    transform: `scale(${layout.scale})`,
  };

  const line: DialogLine | null = current === null ? null
    : current.type === "line"
      ? {
        lineId: current.nodeId,
        textKey: current.textKey,
        ...(current.speakerId === "narrator" ? {} : { speakerKey: `story.character.${current.speakerId}` }),
      }
      : session.choiceQuestion(current);
  const choices: DialogChoice[] = current?.type === "choice"
    ? current.options.map((option) => ({ id: option.id, labelKey: option.textKey }))
    : [];
  const visibleRows = snapshot.rows.filter((row) => row.position !== null && (row.status === "playing" || row.status === "finished"));
  const latestRows = snapshot.rows.slice(0, 8);
  const speakerNow = current === null ? "-" : current.type === "line" ? current.speakerId : "choice";
  const nodeNow = current === null ? t("dev.end") : current.nodeId;

  return (
    <div className="dlg-root" data-locale={props.locale}>
      <header className="dlg-bar">
        <strong className="dlg-bar__title">{t("preview.title")}</strong>
        <label className="dlg-bar__field">
          <span>{t("preview.event_label")}</span>
          <select aria-label={t("preview.event_label")} value={props.eventId} onChange={(event) => props.onSelectEvent(event.target.value)}>
            {props.events.map((eventId) => (
              <option key={eventId} value={eventId}>{`${eventId} ${t(`story.${eventId}.title`)}`}</option>
            ))}
          </select>
        </label>
        <label className="dlg-bar__field">
          <span>{t("preview.locale_label")}</span>
          <select aria-label={t("preview.locale_label")} value={props.locale} onChange={(event) => props.onSelectLocale(event.target.value === "en" ? "en" : "ja")}>
            <option value="ja">日本語</option>
            <option value="en">English</option>
          </select>
        </label>
        <label className="dlg-bar__field dlg-bar__check">
          <input type="checkbox" checked={props.reducedMotion} onChange={(event) => props.onToggleReducedMotion(event.target.checked)} />
          <span>{t("preview.reduce_motion")}</span>
        </label>
        <button type="button" className="dlg-bar__button" onClick={props.onRestart}>{t("preview.restart")}</button>
        <span className="dlg-bar__hint">{t("preview.keys_hint")}</span>
      </header>

      <div className="dlg-stage" data-testid="dialogue-stage" role="region" aria-label={t("preview.title")} style={stageStyle}>
        <div className="dlg-stage__backdrop" aria-hidden="true" />
        <div className="dlg-layer dlg-portraits">
          {session.slots().map((slot) => <PlaceholderPortrait key={slot.characterId} slot={slot} t={t} />)}
        </div>
        <EffectLayer rows={visibleRows} />
        <p className="dlg-layer dlg-stage__note">{t("preview.placeholder_note")}</p>
        {current === null ? (
          <div className="dlg-end dlg-layer" data-testid="dialogue-end">
            <p>{t("preview.end")}</p>
            <button type="button" className="dlg-bar__button" onClick={props.onRestart}>{t("preview.restart")}</button>
          </div>
        ) : (
          <DialogPanel
            t={t}
            line={line}
            choices={choices}
            canAdvance={current.type === "line"}
            canSkip={current.type === "line"}
            reducedMotion={props.reducedMotion}
            pointerMode="passthrough"
            className="dlg-panel"
            onAdvance={() => session.advance()}
            onSkip={() => session.skip()}
            onChoose={(_lineId, choiceId) => session.choose(choiceId)}
          />
        )}
      </div>

      <aside className="dlg-dev" aria-label={t("dev.title")} data-testid="dev-effects">
        <h2>{t("dev.title")}</h2>
        <p data-testid="dev-current">{t("dev.current", { dialogue: session.dialogue.eventId, node: nodeNow, speaker: speakerNow })}</p>
        <p data-testid="dev-counts">{t("dev.counts", { fired: snapshot.fired, replaced: snapshot.replaced, stopped: snapshot.stopped })}</p>
        <p data-testid="dev-reduced">{t("dev.reduced", { state: props.reducedMotion ? t("dev.on") : t("dev.off") })}</p>
        <p>{t("dev.fallback_note")}</p>
        <p>{t("dev.audio_note")}</p>
        {latestRows.length === 0 ? <p>{t("dev.none")}</p> : (
          <table>
            <thead>
              <tr>
                <th>{t("dev.column.asset")}</th>
                <th>{t("dev.column.target")}</th>
                <th>{t("dev.column.line")}</th>
                <th>{t("dev.column.playback")}</th>
                <th>{t("dev.column.status")}</th>
                <th>{t("dev.column.frame")}</th>
                <th>{t("dev.column.position")}</th>
              </tr>
            </thead>
            <tbody>
              {latestRows.map((row) => (
                <tr key={row.id} data-asset-id={row.assetId} data-status={row.status}>
                  <td>{row.assetId}</td>
                  <td>{row.targetId}</td>
                  <td>{row.lineId}</td>
                  <td>{t(`dev.playback.${row.playback}`)}</td>
                  <td>{t(`dev.status.${row.status}`)}</td>
                  <td>{row.frameIndex + 1}/{row.frameCount}</td>
                  <td>{row.position === null ? "-" : `${Math.round(row.position.x)}, ${Math.round(row.position.y)}`}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {snapshot.errors.length > 0 && (
          <div>
            <p>{t("dev.errors")}</p>
            <ul>{snapshot.errors.map((message) => <li key={message}>{message}</li>)}</ul>
          </div>
        )}
      </aside>
    </div>
  );
}
