import type { UserSettings } from "../shell/settings-service.js";
import { normalizeVolume } from "./audio-mixer.js";

/**
 * Persistence contract for all AUDIO01 mixer values through the existing UserSettings port.
 */
export interface PersistedAudioVolumes {
  readonly bgm: number;
  readonly sfx: number;
}

export interface PersistedAudioMixerSettings extends PersistedAudioVolumes {
  readonly master: number;
  readonly voice: number;
  readonly muted: boolean;
}

export function volumesFromUserSettings(settings: Pick<UserSettings, "masterVolume" | "bgmVolume" | "seVolume" | "voiceVolume" | "muted">): PersistedAudioMixerSettings {
  return {
    master: normalizeVolume(settings.masterVolume) ?? 1,
    bgm: normalizeVolume(settings.bgmVolume) ?? 1,
    sfx: normalizeVolume(settings.seVolume) ?? 1,
    voice: normalizeVolume(settings.voiceVolume) ?? 1,
    muted: settings.muted,
  };
}

/** Returns new settings with the given volumes applied. Invalid values keep the existing setting. */
export function applyVolumesToUserSettings<T extends UserSettings>(settings: T, volumes: Partial<PersistedAudioMixerSettings>): T {
  const masterVolume = normalizeVolume(volumes.master ?? settings.masterVolume) ?? settings.masterVolume;
  const bgmVolume = normalizeVolume(volumes.bgm ?? settings.bgmVolume) ?? settings.bgmVolume;
  const seVolume = normalizeVolume(volumes.sfx ?? settings.seVolume) ?? settings.seVolume;
  const voiceVolume = normalizeVolume(volumes.voice ?? settings.voiceVolume) ?? settings.voiceVolume;
  const muted = typeof volumes.muted === "boolean" ? volumes.muted : settings.muted;
  return { ...settings, masterVolume, bgmVolume, seVolume, voiceVolume, muted };
}
