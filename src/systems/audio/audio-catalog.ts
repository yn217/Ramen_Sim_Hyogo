/**
 * AUDIO01 cue catalog (engine-independent).
 *
 * `assetId` refers to ids in data/assets/asset-manifest.json. `null` means no asset is mapped yet;
 * such cues resolve to a silent handle and never throw.
 */
export type AudioKind = "bgm" | "sfx" | "voice";
export type AudioBus = "master" | "bgm" | "sfx" | "voice";

export interface AudioCue {
  readonly id: string;
  readonly kind: AudioKind;
  readonly assetId: string | null;
  readonly bus: AudioBus;
  readonly priority: number;
  readonly cooldownMs?: number;
  readonly loop?: boolean;
}

export const AUDIO_CUES: readonly AudioCue[] = [
  // Scene/event BGM mappings follow the asset manifest's authored purpose. Unmapped scenes stay silent.
  { id: "bgm.title", kind: "bgm", assetId: "BGM001", bus: "bgm", priority: 5, loop: true },
  { id: "bgm.map", kind: "bgm", assetId: "BGM003", bus: "bgm", priority: 5, loop: true },
  { id: "bgm.cooking", kind: "bgm", assetId: "BGM002", bus: "bgm", priority: 5, loop: true },
  { id: "bgm.harbor", kind: "bgm", assetId: "BGM001", bus: "bgm", priority: 5, loop: true },
  { id: "bgm.tasting", kind: "bgm", assetId: "BGM004", bus: "bgm", priority: 6, loop: true },
  { id: "bgm.contest", kind: "bgm", assetId: "BGM005", bus: "bgm", priority: 7, loop: true },
  { id: "bgm.story_event", kind: "bgm", assetId: "BGM006", bus: "bgm", priority: 7, loop: true },
  { id: "bgm.mountain", kind: "bgm", assetId: null, bus: "bgm", priority: 5, loop: true },
  { id: "bgm.festival", kind: "bgm", assetId: null, bus: "bgm", priority: 5, loop: true },
  { id: "bgm.results", kind: "bgm", assetId: null, bus: "bgm", priority: 5, loop: true },

  // SEs map only to assets whose authored purpose matches the cue. Unmapped cues are silent.
  { id: "sfx.button_confirm", kind: "sfx", assetId: "SFX001", bus: "sfx", priority: 5, cooldownMs: 80 },
  { id: "sfx.button_cancel", kind: "sfx", assetId: "SFX002", bus: "sfx", priority: 5, cooldownMs: 80 },
  { id: "sfx.tab_switch", kind: "sfx", assetId: "SFX003", bus: "sfx", priority: 3, cooldownMs: 100 },
  { id: "sfx.slot_drop", kind: "sfx", assetId: "SFX004", bus: "sfx", priority: 6, cooldownMs: 120 },
  { id: "sfx.broth_pour", kind: "sfx", assetId: "SFX005", bus: "sfx", priority: 4, cooldownMs: 180 },
  { id: "sfx.noodle_boil", kind: "sfx", assetId: "SFX006", bus: "sfx", priority: 3, cooldownMs: 250 },
  { id: "sfx.chop", kind: "sfx", assetId: "SFX007", bus: "sfx", priority: 3, cooldownMs: 150 },
  { id: "sfx.pot_bubble", kind: "sfx", assetId: null, bus: "sfx", priority: 2, cooldownMs: 0, loop: true },
  { id: "sfx.roast", kind: "sfx", assetId: null, bus: "sfx", priority: 4, cooldownMs: 120 },
  { id: "sfx.oil_swirl", kind: "sfx", assetId: null, bus: "sfx", priority: 3, cooldownMs: 120 },
  { id: "sfx.recipe_complete", kind: "sfx", assetId: "SFX008", bus: "sfx", priority: 8, cooldownMs: 500 },
  { id: "sfx.taste", kind: "sfx", assetId: "SFX009", bus: "sfx", priority: 6, cooldownMs: 300 },
  { id: "sfx.ingredient_unlock", kind: "sfx", assetId: "SFX010", bus: "sfx", priority: 7, cooldownMs: 400 },
  { id: "sfx.contest_award", kind: "sfx", assetId: "SFX011", bus: "sfx", priority: 8, cooldownMs: 500 },
  { id: "sfx.low_score", kind: "sfx", assetId: "SFX012", bus: "sfx", priority: 7, cooldownMs: 400 },
  { id: "sfx.ingredient_pick", kind: "sfx", assetId: null, bus: "sfx", priority: 4, cooldownMs: 80 },
  { id: "sfx.alert", kind: "sfx", assetId: null, bus: "sfx", priority: 7, cooldownMs: 400 },
];

export interface ManifestAssetLike {
  readonly id: string;
  readonly status: string;
}

/** Asset statuses that the runtime treats as playable. Data itself is never upgraded by code. */
export const PLAYABLE_ASSET_STATUSES: readonly string[] = ["approved", "integrated"];

/** Builds an availability gate from the ASSET01 manifest. Unknown ids are not playable. */
export function createManifestAvailability(assets: readonly ManifestAssetLike[]): (assetId: string) => boolean {
  const playable = new Set(assets.filter((a) => PLAYABLE_ASSET_STATUSES.includes(a.status)).map((a) => a.id));
  return (assetId: string) => playable.has(assetId);
}
