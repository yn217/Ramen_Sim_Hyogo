import type { AudioBus } from "./audio-catalog.js";

export type VolumeBus = "master" | "bgm" | "sfx" | "voice";

export interface VolumeSnapshot {
  readonly master: number;
  readonly bgm: number;
  readonly sfx: number;
  readonly voice: number;
  readonly muted: boolean;
}

export const DEFAULT_VOLUMES: VolumeSnapshot = { master: 1, bgm: 1, sfx: 1, voice: 1, muted: false };

/** Non-finite input is rejected (returns undefined, caller keeps the previous value); finite values are clamped to 0..1. */
export function normalizeVolume(value: number): number | undefined {
  if (typeof value !== "number" || !Number.isFinite(value)) return undefined;
  return Math.min(1, Math.max(0, value));
}

interface MixerState {
  master: number;
  bgm: number;
  sfx: number;
  voice: number;
  muted: boolean;
}

/** Pure gain model. Mute is kept separate from the stored volume so unmuting restores the level. */
export class AudioMixer {
  private state: MixerState;

  constructor(initial: Partial<VolumeSnapshot> = {}) {
    this.state = { ...DEFAULT_VOLUMES };
    for (const bus of ["master", "bgm", "sfx", "voice"] as const) {
      const value = initial[bus];
      if (value === undefined) continue;
      const normalized = normalizeVolume(value);
      if (normalized !== undefined) this.state[bus] = normalized;
    }
    if (typeof initial.muted === "boolean") this.state.muted = initial.muted;
  }

  setVolume(bus: VolumeBus, value: number): boolean {
    const normalized = normalizeVolume(value);
    if (normalized === undefined) return false;
    this.state[bus] = normalized;
    return true;
  }

  setMuted(muted: boolean): void {
    this.state.muted = muted;
  }

  /** Effective gain = master x bus (0 while muted). */
  gainFor(bus: AudioBus): number {
    if (this.state.muted) return 0;
    if (bus === "master") return this.state.master;
    return this.state.master * this.state[bus];
  }

  snapshot(): VolumeSnapshot {
    return { ...this.state };
  }
}
