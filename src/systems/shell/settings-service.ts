export type LocaleId = "ja" | "en";

export interface UserSettings {
  schemaVersion: 1 | 2;
  locale: LocaleId;
  masterVolume: number;
  bgmVolume: number;
  seVolume: number;
  voiceVolume: number;
  muted: boolean;
  reducedMotion: boolean;
  showInputHelp: boolean;
  /** Larger reading text (dialogue, speech bubbles, tasting comments). Missing in older saves = false. */
  largeText: boolean;
}

export interface SettingsPort {
  read(): string | undefined;
  write(serialized: string): void;
}

export interface WebStorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

const SETTINGS_KEY = "ramen-sim-hyogo.settings.v1";

export const DEFAULT_SETTINGS: UserSettings = {
  schemaVersion: 2,
  locale: "ja",
  masterVolume: 1,
  bgmVolume: 1,
  seVolume: 1,
  voiceVolume: 1,
  muted: false,
  reducedMotion: false,
  showInputHelp: true,
  largeText: false,
};

export function validateSettings(value: unknown): UserSettings {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("invalid_settings");
  const candidate = value as Partial<UserSettings>;
  if ((candidate.schemaVersion !== 1 && candidate.schemaVersion !== 2) || (candidate.locale !== "ja" && candidate.locale !== "en") ||
    typeof candidate.bgmVolume !== "number" || !Number.isFinite(candidate.bgmVolume) || candidate.bgmVolume < 0 || candidate.bgmVolume > 1 ||
    typeof candidate.seVolume !== "number" || !Number.isFinite(candidate.seVolume) || candidate.seVolume < 0 || candidate.seVolume > 1 ||
    typeof candidate.reducedMotion !== "boolean" || typeof candidate.showInputHelp !== "boolean" ||
    (candidate.largeText !== undefined && typeof candidate.largeText !== "boolean")) {
    throw new Error("invalid_settings");
  }
  const masterVolume = candidate.schemaVersion === 1 ? 1 : candidate.masterVolume;
  const voiceVolume = candidate.schemaVersion === 1 ? 1 : candidate.voiceVolume;
  const muted = candidate.schemaVersion === 1 ? false : candidate.muted;
  if (typeof masterVolume !== "number" || !Number.isFinite(masterVolume) || masterVolume < 0 || masterVolume > 1 ||
    typeof voiceVolume !== "number" || !Number.isFinite(voiceVolume) || voiceVolume < 0 || voiceVolume > 1 || typeof muted !== "boolean") {
    throw new Error("invalid_settings");
  }
  return {
    schemaVersion: 2,
    locale: candidate.locale,
    masterVolume,
    bgmVolume: candidate.bgmVolume,
    seVolume: candidate.seVolume,
    voiceVolume,
    muted,
    reducedMotion: candidate.reducedMotion,
    showInputHelp: candidate.showInputHelp,
    largeText: candidate.largeText ?? false,
  };
}

/** Persistent app preferences are deliberately isolated from progress SavePort/GameState. */
export class SettingsService {
  constructor(private readonly port: SettingsPort) {}

  load(): { ok: true; settings: UserSettings; source: "stored" | "default" } | { ok: false; code: "invalid_settings" } {
    try {
      const serialized = this.port.read();
      if (serialized === undefined) return { ok: true, settings: structuredClone(DEFAULT_SETTINGS), source: "default" };
      return { ok: true, settings: validateSettings(JSON.parse(serialized)), source: "stored" };
    } catch {
      return { ok: false, code: "invalid_settings" };
    }
  }

  save(settings: UserSettings): { ok: true; settings: UserSettings } | { ok: false; code: "invalid_settings" } {
    try {
      const validated = validateSettings(settings);
      this.port.write(JSON.stringify(validated));
      return { ok: true, settings: validated };
    } catch {
      return { ok: false, code: "invalid_settings" };
    }
  }

  reset(): { ok: true; settings: UserSettings } {
    const settings = structuredClone(DEFAULT_SETTINGS);
    this.port.write(JSON.stringify(settings));
    return { ok: true, settings };
  }
}

/** Web Storage adapter; Storage is injected so domain code never reads a browser global. */
export class WebStorageSettingsPort implements SettingsPort {
  constructor(private readonly storage: WebStorageLike, private readonly key = SETTINGS_KEY) {}
  read(): string | undefined { return this.storage.getItem(this.key) ?? undefined; }
  write(serialized: string): void { this.storage.setItem(this.key, serialized); }
}
