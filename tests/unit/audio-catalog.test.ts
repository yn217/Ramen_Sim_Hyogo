import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { AUDIO_CUES, createManifestAvailability } from "../../src/systems/audio/audio-catalog.js";
import { AudioMixer, normalizeVolume } from "../../src/systems/audio/audio-mixer.js";
import { AudioService } from "../../src/systems/audio/audio-service.js";
import { applyVolumesToUserSettings, volumesFromUserSettings } from "../../src/systems/audio/audio-settings.js";
import { DEFAULT_SETTINGS } from "../../src/systems/shell/settings-service.js";

const manifest = JSON.parse(readFileSync(new URL("../../data/assets/asset-manifest.json", import.meta.url), "utf8")) as {
  assets: { id: string; status: string; group?: string }[];
};

describe("cue catalog against the real ASSET01 manifest", () => {
  it("every mapped asset id exists in the manifest with an audio group", () => {
    const audioIds = new Set(manifest.assets.filter((a) => a.group === "audio").map((a) => a.id));
    for (const cue of AUDIO_CUES) {
      if (cue.assetId === null) continue;
      expect(audioIds.has(cue.assetId), cue.id).toBe(true);
    }
  });

  it("maps every authored BGM and SFX asset to a cue with matching game meaning", () => {
    const mappings = new Map(AUDIO_CUES.filter((cue) => cue.assetId !== null).map((cue) => [cue.assetId!, cue.id]));
    expect([...mappings.keys()].filter((id) => id.startsWith("BGM")).sort()).toEqual(["BGM001", "BGM002", "BGM003", "BGM004", "BGM005", "BGM006"]);
    expect([...mappings.keys()].filter((id) => id.startsWith("SFX")).sort()).toEqual(["SFX001", "SFX002", "SFX003", "SFX004", "SFX005", "SFX006", "SFX007", "SFX008", "SFX009", "SFX010", "SFX011", "SFX012"]);
    expect(mappings.get("BGM004")).toBe("bgm.tasting");
    expect(mappings.get("BGM005")).toBe("bgm.contest");
    expect(mappings.get("BGM006")).toBe("bgm.story_event");
    expect(mappings.get("SFX003")).toBe("sfx.tab_switch");
    expect(mappings.get("SFX005")).toBe("sfx.broth_pour");
    expect(mappings.get("SFX006")).toBe("sfx.noodle_boil");
    expect(mappings.get("SFX007")).toBe("sfx.chop");
    expect(mappings.get("SFX010")).toBe("sfx.ingredient_unlock");
    expect(mappings.get("SFX011")).toBe("sfx.contest_award");
    expect(mappings.get("SFX012")).toBe("sfx.low_score");
    expect(AUDIO_CUES.find((cue) => cue.id === "bgm.title")?.assetId).toBe("BGM001");
  });

  it("cue ids are unique and bus matches kind", () => {
    const ids = AUDIO_CUES.map((c) => c.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const cue of AUDIO_CUES) {
      expect(cue.bus).toBe(cue.kind === "bgm" ? "bgm" : cue.kind);
    }
  });

  it("with no audio asset approved, the whole catalog is silent and never throws", () => {
    const isPlayable = createManifestAvailability(manifest.assets);
    const calls: string[] = [];
    const service = new AudioService({
      port: { start: (r) => { calls.push(r.assetId); return { setGain: () => undefined, stop: () => undefined }; } },
      clock: { now: () => 0 },
      isPlayable,
    });
    for (const cue of AUDIO_CUES) {
      if (cue.kind === "bgm") service.transitionBgm(cue.id, 0);
      else service.play(cue.id);
    }
    expect(calls).toEqual([]);
  });

  it("the availability gate follows manifest status (approved/integrated only)", () => {
    const isPlayable = createManifestAvailability([
      { id: "A", status: "planned" },
      { id: "B", status: "review" },
      { id: "C", status: "approved" },
      { id: "D", status: "integrated" },
    ]);
    expect([isPlayable("A"), isPlayable("B"), isPlayable("C"), isPlayable("D"), isPlayable("missing")]).toEqual([false, false, true, true, false]);
  });
});

describe("mixer", () => {
  it("normalizes finite values into 0..1 and rejects non-finite", () => {
    expect(normalizeVolume(0.4)).toBe(0.4);
    expect(normalizeVolume(2)).toBe(1);
    expect(normalizeVolume(-2)).toBe(0);
    expect(normalizeVolume(Number.POSITIVE_INFINITY)).toBeUndefined();
    expect(normalizeVolume(Number.NaN)).toBeUndefined();
  });

  it("mute is separate from stored volume and effective gain is master x bus", () => {
    const mixer = new AudioMixer({ master: 0.5, bgm: 0.8 });
    expect(mixer.gainFor("bgm")).toBeCloseTo(0.4);
    mixer.setMuted(true);
    expect(mixer.gainFor("bgm")).toBe(0);
    expect(mixer.snapshot()).toMatchObject({ master: 0.5, bgm: 0.8, muted: true });
    mixer.setMuted(false);
    expect(mixer.gainFor("bgm")).toBeCloseTo(0.4);
  });

  it("invalid initial values fall back to defaults", () => {
    const mixer = new AudioMixer({ sfx: Number.NaN, voice: 0.3 });
    expect(mixer.snapshot()).toMatchObject({ sfx: 1, voice: 0.3, master: 1, muted: false });
  });
});

describe("volume persistence adapter over UserSettings", () => {
  it("maps bgmVolume and seVolume and keeps other settings untouched", () => {
    expect(volumesFromUserSettings({ masterVolume: 0.8, bgmVolume: 0.3, seVolume: 0, voiceVolume: 0.45, muted: true })).toEqual({ master: 0.8, bgm: 0.3, sfx: 0, voice: 0.45, muted: true });
    const updated = applyVolumesToUserSettings(DEFAULT_SETTINGS, { bgm: 0.25, sfx: 0.6 });
    expect(updated).toEqual({ ...DEFAULT_SETTINGS, bgmVolume: 0.25, seVolume: 0.6 });
  });

  it("invalid volumes keep the existing setting instead of corrupting it", () => {
    const updated = applyVolumesToUserSettings(DEFAULT_SETTINGS, { master: Number.NaN, bgm: Number.NaN, sfx: 0.5, voice: 2 });
    expect(updated.masterVolume).toBe(DEFAULT_SETTINGS.masterVolume);
    expect(updated.bgmVolume).toBe(DEFAULT_SETTINGS.bgmVolume);
    expect(updated.seVolume).toBe(0.5);
    expect(updated.voiceVolume).toBe(DEFAULT_SETTINGS.voiceVolume);
  });
});
