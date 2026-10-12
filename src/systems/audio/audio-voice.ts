/**
 * Voice line resolution (AUDIO01 voice lane). Engine-independent.
 *
 * Every current cast entry is `not_generated` / `unverified`, so every line resolves to silent text-only dialogue.
 * A line is voiced only when the profile is recorded AND its rights are cleared AND a track exists for the same
 * locale and lineId. A missing locale never falls back to another language's track.
 */

export interface VoiceCastEntry {
  readonly id: string;
  readonly characterId: string;
  readonly assetState: string;
  readonly rightsStatus: string;
}

export interface VoiceCasting {
  readonly voices: readonly VoiceCastEntry[];
  readonly legacySpeakerIds: Readonly<Record<string, string>>;
}

export type VoiceLocale = "ja" | "en";

export interface RecordedVoiceTrack {
  readonly assetId: string;
}

export type VoiceResolution =
  | { readonly kind: "voice"; readonly voiceProfileId: string; readonly assetId: string }
  | {
      readonly kind: "silent";
      readonly reason: "no_profile" | "not_recorded" | "rights_not_cleared" | "no_track_for_locale";
    };

export interface VoiceLineRequest {
  readonly speakerId: string;
  readonly lineId: string;
  readonly locale: VoiceLocale;
}

/** Keys are `${voiceProfileId}|${locale}|${lineId}`. Provided by the recording pipeline, empty until recording exists. */
export function recordedTrackKey(voiceProfileId: string, locale: VoiceLocale, lineId: string): string {
  return `${voiceProfileId}|${locale}|${lineId}`;
}

export function resolveVoiceLine(
  request: VoiceLineRequest,
  casting: VoiceCasting,
  recordedTracks: ReadonlyMap<string, RecordedVoiceTrack>,
): VoiceResolution {
  const characterId = casting.legacySpeakerIds[request.speakerId] ?? request.speakerId;
  const profile = casting.voices.find((voice) => voice.characterId === characterId);
  if (profile === undefined) return { kind: "silent", reason: "no_profile" };
  if (profile.assetState !== "recorded") return { kind: "silent", reason: "not_recorded" };
  if (profile.rightsStatus !== "cleared") return { kind: "silent", reason: "rights_not_cleared" };
  const track = recordedTracks.get(recordedTrackKey(profile.id, request.locale, request.lineId));
  if (track === undefined) return { kind: "silent", reason: "no_track_for_locale" };
  return { kind: "voice", voiceProfileId: profile.id, assetId: track.assetId };
}
