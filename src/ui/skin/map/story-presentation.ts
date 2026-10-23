import presentationData from "../../../../data/story/event-presentation.json" with { type: "json" };

/**
 * How a story event is introduced and shown (Issues #41 / #42). Pure data resolution: nothing here starts a dialogue, grants a
 * reward or touches the save. Unknown ids, modes or presets always degrade to the plain portrait conversation.
 */
export type PresentationMode = "portrait" | "cutin" | "fullscreen_cg";
export type TransitionPreset = "dialogue" | "discovery" | "dramatic" | "chapter_cg" | "minigame";

/**
 * One shot of an event cinematic (Issue #94): what is shown, for how long, with which camera move, caption and sound cue.
 * `visual` is an approved CG assetId or a `rough:` placeholder composition (anonymous layout sketch, never final art).
 * Display only: shots never grant rewards or advance the conversation.
 */
export interface ShotSpec {
  id: string;
  phase: "anticipation" | "impact" | "hold";
  durationMs: number;
  visual?: string;
  camera?: { scaleFrom?: number; scaleTo?: number; panX?: number; panY?: number };
  /** story locale key for a short on-screen caption (onomatopoeia / beat), never baked into images. */
  captionKey?: string;
  /** Audio cue id (played only when the audio exists; silent otherwise). */
  soundCueId?: string;
}

export interface PresentationSpec { mode: PresentationMode; preset: TransitionPreset; illustrationAssetId?: string | null; shots?: readonly ShotSpec[] }
export interface PresentationEventInfo { id: string; chapter?: string | undefined; category?: string | undefined; rewards?: readonly { kind: string }[] | undefined }

interface Rule { when: { chapter?: string[]; category?: string[]; rewardKind?: string }; use: Partial<PresentationSpec> }
export interface PresentationData { version: string; default: PresentationSpec; rules: Rule[]; byEvent: Record<string, Partial<PresentationSpec>> }

const MODES: readonly PresentationMode[] = ["portrait", "cutin", "fullscreen_cg"];
const PRESETS: readonly TransitionPreset[] = ["dialogue", "discovery", "dramatic", "chapter_cg", "minigame"];
const PLAIN: PresentationSpec = { mode: "portrait", preset: "dialogue" };

const sanitize = (spec: Partial<PresentationSpec> | undefined, base: PresentationSpec): PresentationSpec => {
  const illustrationAssetId = spec?.illustrationAssetId !== undefined ? spec.illustrationAssetId : base.illustrationAssetId;
  return {
    mode: spec?.mode && MODES.includes(spec.mode) ? spec.mode : base.mode,
    preset: spec?.preset && PRESETS.includes(spec.preset) ? spec.preset : base.preset,
    ...(illustrationAssetId !== undefined ? { illustrationAssetId } : {}),
    ...(spec?.shots !== undefined ? { shots: sanitizeShots(spec.shots) } : base.shots !== undefined ? { shots: base.shots } : {}),
  };
};

const SHOT_PHASES: readonly ShotSpec["phase"][] = ["anticipation", "impact", "hold"];
/** Drops malformed shots instead of failing the event; durations are clamped to 100..4000 ms. */
export function sanitizeShots(shots: readonly ShotSpec[] | undefined): readonly ShotSpec[] {
  if (!Array.isArray(shots)) return [];
  return shots.filter((shot) => typeof shot?.id === "string" && SHOT_PHASES.includes(shot.phase) && Number.isFinite(shot.durationMs))
    .map((shot) => ({ ...shot, durationMs: Math.min(4000, Math.max(100, shot.durationMs)) }));
}

/** Total playback time of a shot list (0 when none). */
export const shotListDuration = (shots: readonly ShotSpec[] | undefined): number => (shots ?? []).reduce((sum, shot) => sum + shot.durationMs, 0);

/** First matching rule wins; a per-event entry overrides it. */
export function resolveStoryPresentation(event: PresentationEventInfo, data: PresentationData = presentationData as unknown as PresentationData): PresentationSpec {
  const base = sanitize(data.default, PLAIN);
  const rule = data.rules.find(({ when }) =>
    (!when.chapter || (event.chapter !== undefined && when.chapter.includes(event.chapter))) &&
    (!when.category || (event.category !== undefined && when.category.includes(event.category))) &&
    (!when.rewardKind || (event.rewards ?? []).some((reward) => reward.kind === when.rewardKind)));
  const ruled = sanitize(rule?.use, base);
  return Object.hasOwn(data.byEvent, event.id) ? sanitize(data.byEvent[event.id], ruled) : ruled;
}

/**
 * What can actually be shown. A full-screen CG needs a delivered illustration; without one the scene stays the portrait
 * conversation (the chapter title card still plays). `hasIllustration` is supplied by the asset layer.
 */
export function effectiveMode(spec: PresentationSpec, hasIllustration: (assetId: string) => boolean): PresentationMode {
  if (spec.mode !== "fullscreen_cg") return spec.mode;
  return spec.illustrationAssetId && hasIllustration(spec.illustrationAssetId) ? "fullscreen_cg" : "portrait";
}

export interface PresetTiming { coverMs: number; cardMs: number; revealMs: number; card: boolean }
const TIMING: Readonly<Record<TransitionPreset, PresetTiming>> = {
  dialogue: { coverMs: 140, cardMs: 0, revealMs: 180, card: false },
  discovery: { coverMs: 220, cardMs: 700, revealMs: 240, card: true },
  dramatic: { coverMs: 160, cardMs: 360, revealMs: 200, card: true },
  chapter_cg: { coverMs: 280, cardMs: 1100, revealMs: 320, card: true },
  minigame: { coverMs: 240, cardMs: 500, revealMs: 240, card: true },
};
/** Reduced motion: no waiting at all; the final conversation screen is reached immediately. */
export const timingFor = (preset: TransitionPreset, reducedMotion: boolean): PresetTiming =>
  reducedMotion ? { coverMs: 0, cardMs: 0, revealMs: 0, card: false } : TIMING[preset];

/** Data check used by tests: every override targets a real event and only known modes/presets are used. */
export function validatePresentationData(data: PresentationData, eventIds: readonly string[]): string[] {
  const problems: string[] = [];
  const known = new Set(eventIds);
  const check = (where: string, spec: Partial<PresentationSpec> | undefined) => {
    if (spec?.mode !== undefined && !MODES.includes(spec.mode)) problems.push(`${where}: unknown mode ${spec.mode}`);
    if (spec?.preset !== undefined && !PRESETS.includes(spec.preset)) problems.push(`${where}: unknown preset ${spec.preset}`);
  };
  check("default", data.default);
  data.rules.forEach((rule, index) => check(`rules[${index}]`, rule.use));
  for (const [id, spec] of Object.entries(data.byEvent)) {
    if (!known.has(id)) problems.push(`byEvent.${id}: unknown event`);
    check(`byEvent.${id}`, spec);
  }
  return problems;
}
