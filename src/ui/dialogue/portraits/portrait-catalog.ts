/**
 * DIA02 portrait catalog. Resolves a dialogue speakerId to a portrait ID, an
 * expression ID and a voice profile, using the data files as parsed input.
 *
 * Inputs are the parsed contents of:
 * - data/dialogues/story-characters.json (characters, legacySpeakerIdMigration)
 * - data/voices/casting.json (voices)
 *
 * Old roles (gen, hinata, ao, ...) are never shown as speakers. They are reported
 * as `legacy_speaker_id` with their replacement, for save-data migration only.
 * Narration (`narrator`) has no portrait.
 */

export interface StoryCharacterRecord {
  readonly id: string;
  readonly type?: string;
  readonly portraitAssetId?: string | null;
  readonly expressionAssetId?: string | null;
  readonly voiceProfileId?: string | null;
}

export interface StoryCharactersData {
  readonly characters: readonly StoryCharacterRecord[];
  readonly legacySpeakerIdMigration?: Readonly<Record<string, string>>;
}

export interface VoiceCastingData {
  readonly voices: readonly { readonly id: string; readonly characterId: string }[];
}

export interface PortraitCharacter {
  readonly id: string;
  /** Neutral portrait used when no expression is requested or the requested one is unknown. */
  readonly defaultPortraitId: string;
  /** Every expression ID this character may display. Always includes the default. */
  readonly expressionIds: readonly string[];
  readonly voiceProfileId: string | null;
}

export type SpeakerResolution =
  | { readonly kind: "narration" }
  | { readonly kind: "character"; readonly character: PortraitCharacter }
  | { readonly kind: "unknown"; readonly reason: "legacy_speaker_id" | "unknown_speaker"; readonly replacementId?: string };

export interface PortraitResolution {
  readonly characterId: string;
  /** Base sprite that stays on screen (for Koharu, CH001). */
  readonly portraitId: string;
  /** Expression layer or expression sprite to show. Equals portraitId when it is the default. */
  readonly expressionId: string;
  /** True when a requested expression was not available and the default was used instead. */
  readonly expressionFallback: boolean;
}

export interface PortraitCatalogOptions {
  /**
   * Koharu's expression IDs. Story-characters.json does not list them, so the default
   * is the CH001 base plus CH002-CH009, which the dialogue data uses. Extend this when
   * the expression sheet is confirmed.
   */
  readonly koharuExpressionIds?: readonly string[];
}

export const KOHARU_CHARACTER_ID = "koharu";
export const NARRATOR_SPEAKER_ID = "narrator";
const DEFAULT_KOHARU_EXPRESSION_IDS: readonly string[] = ["CH001", "CH002", "CH003", "CH004", "CH005", "CH006", "CH007", "CH008", "CH009"];

const ASSET_ID = /^CH\d{3}$/;

export class PortraitCatalog {
  private readonly characters: ReadonlyMap<string, PortraitCharacter>;
  private readonly legacy: ReadonlyMap<string, string>;

  private constructor(characters: Map<string, PortraitCharacter>, legacy: Map<string, string>) {
    this.characters = characters;
    this.legacy = legacy;
  }

  static fromData(stories: StoryCharactersData, casting: VoiceCastingData, options: PortraitCatalogOptions = {}): PortraitCatalog {
    const characters = new Map<string, PortraitCharacter>();
    const voiceByCharacter = new Map<string, string>();
    for (const voice of casting.voices) {
      if (!voice.id || !voice.characterId) throw new Error("invalid_voice_casting");
      if (voiceByCharacter.has(voice.characterId)) throw new Error(`duplicate_voice_casting:${voice.characterId}`);
      voiceByCharacter.set(voice.characterId, voice.id);
    }

    for (const record of stories.characters) {
      if (!record.id) throw new Error("invalid_story_character");
      if (characters.has(record.id)) throw new Error(`duplicate_story_character:${record.id}`);
      if (record.type === "narration_only" || record.id === NARRATOR_SPEAKER_ID) continue;
      if (!record.portraitAssetId || !ASSET_ID.test(record.portraitAssetId)) throw new Error(`invalid_portrait_asset:${record.id}`);

      const defaultPortraitId = record.portraitAssetId;
      const expressions = record.id === KOHARU_CHARACTER_ID
        ? [...(options.koharuExpressionIds ?? DEFAULT_KOHARU_EXPRESSION_IDS)]
        : [defaultPortraitId, ...(record.expressionAssetId ? [record.expressionAssetId] : [])];
      if (!expressions.includes(defaultPortraitId)) expressions.unshift(defaultPortraitId);
      if (expressions.some((id) => !ASSET_ID.test(id))) throw new Error(`invalid_expression_asset:${record.id}`);

      const voiceProfileId = record.voiceProfileId ?? null;
      if (voiceProfileId !== null && voiceByCharacter.get(record.id) !== voiceProfileId) {
        throw new Error(`voice_profile_mismatch:${record.id}`);
      }

      characters.set(record.id, {
        id: record.id,
        defaultPortraitId,
        expressionIds: [...new Set(expressions)],
        voiceProfileId,
      });
    }

    const legacy = new Map<string, string>(Object.entries(stories.legacySpeakerIdMigration ?? {}));
    return new PortraitCatalog(characters, legacy);
  }

  /** Narration, a playable character, or an unknown speaker. Legacy IDs get their replacement for migration. */
  resolveSpeaker(speakerId: string): SpeakerResolution {
    if (speakerId === NARRATOR_SPEAKER_ID) return { kind: "narration" };
    const character = this.characters.get(speakerId);
    if (character) return { kind: "character", character };
    const replacementId = this.legacy.get(speakerId);
    if (replacementId !== undefined) return { kind: "unknown", reason: "legacy_speaker_id", replacementId };
    return { kind: "unknown", reason: "unknown_speaker" };
  }

  /** Portrait and expression for a speaker. Null for narration or unknown speakers. An unknown expression falls back to the default. */
  resolvePortrait(speakerId: string, expressionId?: string): PortraitResolution | null {
    const resolved = this.resolveSpeaker(speakerId);
    if (resolved.kind !== "character") return null;
    const { character } = resolved;
    const requested = expressionId ?? character.defaultPortraitId;
    const known = character.expressionIds.includes(requested);
    return {
      characterId: character.id,
      portraitId: character.defaultPortraitId,
      expressionId: known ? requested : character.defaultPortraitId,
      expressionFallback: expressionId !== undefined && !known,
    };
  }

  /** Voice profile ID for a speaker, or null (silent text dialogue). */
  resolveVoice(speakerId: string): string | null {
    const resolved = this.resolveSpeaker(speakerId);
    return resolved.kind === "character" ? resolved.character.voiceProfileId : null;
  }

  get characterIds(): readonly string[] {
    return [...this.characters.keys()];
  }
}
