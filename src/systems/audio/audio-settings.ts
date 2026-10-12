import type { UserSettings } from "../shell/settings-service.js";
import { normalizeVolume } from "./audio-mixer.js";

/**
 * Persistence contract for AUDIO01 volumes. Only BGM and SFX volumes are persisted, through the existing
 * UserSettings (bgmVolume, seVolume) via SettingsService. Master, voice and mute have no settings field and are
 * session-only.
 */
export interface PersistedAudioVolumes {
  readonly bgm: number;
  readonly sfx: number;
}

export function volumesFromUserSettings(settings: Pick<UserSettings, "bgmVolume" | "seVolume">): PersistedAudioVolumes {
  return {
    bgm: normalizeVolume(settings.bgmVolume) ?? 1,
    sfx: normalizeVolume(settings.seVolume) ?? 1,
  };
}

/** Returns new settings with the given volumes applied. Invalid values keep the existing setting. */
export function applyVolumesToUserSettings<T extends UserSettings>(settings: T, volumes: PersistedAudioVolumes): T {
  const bgmVolume = normalizeVolume(volumes.bgm) ?? settings.bgmVolume;
  const seVolume = normalizeVolume(volumes.sfx) ?? settings.seVolume;
  return { ...settings, bgmVolume, seVolume };
}
