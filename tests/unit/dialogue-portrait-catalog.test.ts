import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { PortraitCatalog, type StoryCharactersData, type VoiceCastingData } from "../../src/ui/dialogue/portraits/portrait-catalog.js";

const root = join(import.meta.dirname, "..", "..");
const readJson = <T>(relative: string): T => JSON.parse(readFileSync(join(root, relative), "utf8")) as T;

const stories = readJson<StoryCharactersData>("data/dialogues/story-characters.json");
const casting = readJson<VoiceCastingData>("data/voices/casting.json");
const dialogues = readJson<{ dialogues: { nodes: { type: string; speakerId?: string; expressionId?: string }[] }[] }>(
  "data/dialogues/story-dialogues.json",
);

const catalog = PortraitCatalog.fromData(stories, casting);

describe("PortraitCatalog from story-characters and casting data", () => {
  it("has Koharu plus exactly five NPCs, and no narrator as a character", () => {
    expect([...catalog.characterIds].sort()).toEqual(["akari", "kiritan", "koharu", "one", "yukari", "zunko"]);
    expect(catalog.characterIds).toHaveLength(6);
    expect(catalog.resolveSpeaker("narrator")).toEqual({ kind: "narration" });
  });

  it("resolves each NPC to its portrait and voice profile from the data files", () => {
    expect(catalog.resolvePortrait("zunko", "CH016")).toEqual({
      characterId: "zunko",
      portraitId: "CH015",
      expressionId: "CH016",
      expressionFallback: false,
    });
    expect(catalog.resolveVoice("zunko")).toBe("voice.zunko");
    expect(catalog.resolveVoice("kiritan")).toBe("voice.kiritan");
    expect(catalog.resolveVoice("one")).toBe("voice.one");
    expect(catalog.resolveVoice("yukari")).toBe("voice.yukari");
    expect(catalog.resolveVoice("akari")).toBe("voice.akari");
  });

  it("gives Koharu CH001 as the base sprite with her face layer as the expression", () => {
    expect(catalog.resolvePortrait("koharu", "CH003")).toEqual({
      characterId: "koharu",
      portraitId: "CH001",
      expressionId: "CH003",
      expressionFallback: false,
    });
    expect(catalog.resolveVoice("koharu")).toBeNull();
  });

  it("falls back to the default expression when the requested one is unknown", () => {
    expect(catalog.resolvePortrait("zunko", "CH045")).toEqual({
      characterId: "zunko",
      portraitId: "CH015",
      expressionId: "CH015",
      expressionFallback: true,
    });
    expect(catalog.resolvePortrait("koharu", "CH999")).toMatchObject({ expressionId: "CH001", expressionFallback: true });
  });

  it("uses the default expression without marking a fallback when none is requested", () => {
    expect(catalog.resolvePortrait("one")).toEqual({
      characterId: "one",
      portraitId: "CH017",
      expressionId: "CH017",
      expressionFallback: false,
    });
  });

  it("never resolves a legacy NPC ID as a speaker and reports the migration target", () => {
    expect(catalog.resolveSpeaker("gen")).toEqual({ kind: "unknown", reason: "legacy_speaker_id", replacementId: "zunko" });
    expect(catalog.resolveSpeaker("camille")).toEqual({ kind: "unknown", reason: "legacy_speaker_id", replacementId: "one" });
    expect(catalog.resolvePortrait("hinata")).toBeNull();
    expect(catalog.resolveVoice("ren")).toBeNull();
  });

  it("returns null for unknown speakers", () => {
    expect(catalog.resolveSpeaker("nobody")).toEqual({ kind: "unknown", reason: "unknown_speaker" });
    expect(catalog.resolvePortrait("nobody")).toBeNull();
  });

  it("resolves every speaker and expression used in story-dialogues.json", () => {
    const speakers = new Set<string>();
    for (const dialogue of dialogues.dialogues) {
      for (const node of dialogue.nodes) {
        if (node.type !== "line" || node.speakerId === undefined) continue;
        speakers.add(node.speakerId);
        const resolved = catalog.resolveSpeaker(node.speakerId);
        expect(resolved.kind, `speaker ${node.speakerId}`).not.toBe("unknown");
        if (node.expressionId !== undefined) {
          const portrait = catalog.resolvePortrait(node.speakerId, node.expressionId);
          expect(portrait?.expressionFallback, `${node.speakerId}:${node.expressionId}`).toBe(false);
        }
      }
    }
    expect([...speakers].sort()).toEqual(["akari", "kiritan", "koharu", "narrator", "one", "yukari", "zunko"]);
  });

  it("rejects casting data whose voice profile disagrees with the character record", () => {
    const badCasting: VoiceCastingData = { voices: [{ id: "voice.other", characterId: "zunko" }] };
    expect(() => PortraitCatalog.fromData(stories, badCasting)).toThrow("voice_profile_mismatch:zunko");
  });

  it("rejects duplicate character IDs", () => {
    const duplicate: StoryCharactersData = { characters: [...stories.characters, stories.characters[1]!] };
    expect(() => PortraitCatalog.fromData(duplicate, casting)).toThrow("duplicate_story_character:zunko");
  });
});
