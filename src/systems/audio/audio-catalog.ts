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
  // BGM. title / mountain / festival / results have no mapped asset yet (silent).
  { id: "bgm.title", kind: "bgm", assetId: null, bus: "bgm", priority: 5, loop: true },
  { id: "bgm.map", kind: "bgm", assetId: "BGM003", bus: "bgm", priority: 5, loop: true },
  { id: "bgm.cooking", kind: "bgm", assetId: "BGM002", bus: "bgm", priority: 5, loop: true },
  { id: "bgm.harbor", kind: "bgm", assetId: "BGM001", bus: "bgm", priority: 5, loop: true },
  { id: "bgm.mountain", kind: "bgm", assetId: null, bus: "bgm", priority: 5, loop: true },
  { id: "bgm.festival", kind: "bgm", assetId: null, bus: "bgm", priority: 5, loop: true },
  { id: "bgm.results", kind: "bgm", assetId: null, bus: "bgm", priority: 5, loop: true },

  // SE. Ambiguous mappings are listed in the audio report; unmapped ones stay silent.
  { id: "sfx.button_confirm", kind: "sfx", assetId: "SFX001", bus: "sfx", priority: 5, cooldownMs: 80 },
  { id: "sfx.button_cancel", kind: "sfx", assetId: "SFX002", bus: "sfx", priority: 5, cooldownMs: 80 },
  { id: "sfx.ingredient_pick", kind: "sfx", assetId: null, bus: "sfx", priority: 4, cooldownMs: 80 },
  { id: "sfx.slot_drop", kind: "sfx", assetId: "SFX004", bus: "sfx", priority: 6, cooldownMs: 120 },
  // CFX006 boiling: looping, so it needs a stop token and a concurrency cap (enforced by the service).
  { id: "sfx.pot_bubble", kind: "sfx", assetId: null, bus: "sfx", priority: 2, cooldownMs: 0, loop: true },
  { id: "sfx.roast", kind: "sfx", assetId: null, bus: "sfx", priority: 4, cooldownMs: 120 },
  { id: "sfx.oil_swirl", kind: "sfx", assetId: null, bus: "sfx", priority: 3, cooldownMs: 120 },
  { id: "sfx.taste", kind: "sfx", assetId: "SFX009", bus: "sfx", priority: 6, cooldownMs: 300 },
  { id: "sfx.recipe_complete", kind: "sfx", assetId: "SFX008", bus: "sfx", priority: 8, cooldownMs: 500 },
  { id: "sfx.alert", kind: "sfx", assetId: "SFX012", bus: "sfx", priority: 7, cooldownMs: 400 },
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
