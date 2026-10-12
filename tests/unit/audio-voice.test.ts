import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { applyVolumesToUserSettings, volumesFromUserSettings } from "../../src/systems/audio/audio-settings.js";
import { AudioService } from "../../src/systems/audio/audio-service.js";
import { recordedTrackKey, resolveVoiceLine, type RecordedVoiceTrack, type VoiceCasting } from "../../src/systems/audio/audio-voice.js";
import { SettingsService, WebStorageSettingsPort, type WebStorageLike } from "../../src/systems/shell/settings-service.js";

const casting = JSON.parse(readFileSync(new URL("../../data/voices/casting.json", import.meta.url), "utf8")) as VoiceCasting;
const NO_TRACKS = new Map<string, RecordedVoiceTrack>();

class FakeWebStorage implements WebStorageLike {
  private readonly values = new Map<string, string>();
  getItem(key: string): string | null { return this.values.get(key) ?? null; }
  setItem(key: string, value: string): void { this.values.set(key, value); }
}

describe("voice resolution against data/voices/casting.json", () => {
  it("all five cast members are not generated and rights unverified, so every line is silent", () => {
    expect(casting.voices).toHaveLength(5);
    for (const voice of casting.voices) {
      expect(voice.assetState).toBe("not_generated");
      expect(voice.rightsStatus).toBe("unverified");
    }
    for (const speakerId of ["gen", "hinata", "ao", "ren", "sumi", "shio", "camille", "yuki", "midori", "zunko", "kiritan", "one", "yukari", "akari"]) {
      const result = resolveVoiceLine({ speakerId, lineId: "L1", locale: "ja" }, casting, NO_TRACKS);
      expect(result.kind, speakerId).toBe("silent");
    }
  });

  it("narrator and Koharu have no voice profile and are silent text", () => {
    expect(resolveVoiceLine({ speakerId: "narrator", lineId: "L1", locale: "ja" }, casting, NO_TRACKS)).toEqual({ kind: "silent", reason: "no_profile" });
    expect(resolveVoiceLine({ speakerId: "koharu", lineId: "L1", locale: "ja" }, casting, NO_TRACKS)).toEqual({ kind: "silent", reason: "no_profile" });
  });

  it("legacy speaker ids map onto the migrated cast (for example sumi/shio -> yukari)", () => {
    const sumi = resolveVoiceLine({ speakerId: "sumi", lineId: "L1", locale: "ja" }, casting, NO_TRACKS);
    expect(sumi).toEqual({ kind: "silent", reason: "not_recorded" });
  });

  it("a fully cleared, recorded track is voiced only for the same locale and line, never falling back to another locale", () => {
    const hypothetical: VoiceCasting = {
      legacySpeakerIds: {},
      voices: [{ id: "voice.zunko", characterId: "zunko", assetState: "recorded", rightsStatus: "cleared" }],
    };
    const tracks = new Map<string, RecordedVoiceTrack>([[recordedTrackKey("voice.zunko", "ja", "L1"), { assetId: "VO_ZUNKO_JA_L1" }]]);
    expect(resolveVoiceLine({ speakerId: "zunko", lineId: "L1", locale: "ja" }, hypothetical, tracks)).toEqual({
      kind: "voice",
      voiceProfileId: "voice.zunko",
      assetId: "VO_ZUNKO_JA_L1",
    });
    expect(resolveVoiceLine({ speakerId: "zunko", lineId: "L1", locale: "en" }, hypothetical, tracks)).toEqual({ kind: "silent", reason: "no_track_for_locale" });
    expect(resolveVoiceLine({ speakerId: "zunko", lineId: "L2", locale: "ja" }, hypothetical, tracks)).toEqual({ kind: "silent", reason: "no_track_for_locale" });
  });

  it("unverified-rights recordings stay silent even when a track file exists", () => {
    const unverified: VoiceCasting = {
      legacySpeakerIds: {},
      voices: [{ id: "voice.zunko", characterId: "zunko", assetState: "recorded", rightsStatus: "unverified" }],
    };
    const tracks = new Map<string, RecordedVoiceTrack>([[recordedTrackKey("voice.zunko", "ja", "L1"), { assetId: "VO" }]]);
    expect(resolveVoiceLine({ speakerId: "zunko", lineId: "L1", locale: "ja" }, unverified, tracks)).toEqual({ kind: "silent", reason: "rights_not_cleared" });
  });
});

describe("user operation: dialogue advances without voice and the volume survives reload", () => {
  it("text-only dialogue with an unavailable voice never waits on audio, and saved volumes reload into the service", () => {
    const storage = new FakeWebStorage();
    const preferences = new SettingsService(new WebStorageSettingsPort(storage));
    const started: string[] = [];
    let t = 0;
    const clock = { now: () => t };
    const port = {
      start: (r: { assetId: string }) => { started.push(r.assetId); return { setGain: () => undefined, stop: () => undefined }; },
    };
    // Dialogue advance: each line resolves to silent voice and the caller moves on immediately.
    const service = new AudioService({ port, clock, isPlayable: () => false });
    for (let line = 0; line < 30; line++) {
      const resolution = resolveVoiceLine({ speakerId: "zunko", lineId: `L${line}`, locale: "ja" }, casting, NO_TRACKS);
      if (resolution.kind === "voice") service.play(`voice.${resolution.voiceProfileId}`);
      t += 1500;
    }
    expect(started).toEqual([]);

    // The player lowers BGM and SE; the adapter persists them through the existing settings.
    service.setVolume("bgm", 0.3);
    service.setVolume("sfx", 0.2);
    const current = preferences.load();
    expect(current.ok).toBe(true);
    if (!current.ok) return;
    const updated = applyVolumesToUserSettings(current.settings, service.getVolumes());
    expect(preferences.save(updated).ok).toBe(true);

    // Reload with a new service instance: volumes come back from stored settings.
    const reloaded = new SettingsService(new WebStorageSettingsPort(storage)).load();
    expect(reloaded.ok).toBe(true);
    if (!reloaded.ok) return;
    const restored = new AudioService({ port, clock, isPlayable: () => false, volumes: volumesFromUserSettings(reloaded.settings) });
    expect(restored.getVolumes()).toMatchObject({ bgm: 0.3, sfx: 0.2 });
  });
});
