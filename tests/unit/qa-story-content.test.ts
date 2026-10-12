import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  lintEffectManifest,
  lintLocalePair,
  lintStoryContent,
  lintStoryRegionGating,
  permutations,
  simulateRegionVisits,
  type QaIssue,
  type StoryContentInput,
  type StoryEventRecord,
} from "../../src/systems/qa/index.js";
import type { DialogueDefinition } from "../../src/systems/dialogue/DialogueRunner.js";

const load = <T = any>(path: string): T => JSON.parse(readFileSync(new URL(path, import.meta.url), "utf8")) as T;
const errorsOf = (issues: QaIssue[]) => issues.filter((issue) => issue.severity === "error");
const codes = (issues: QaIssue[], severity: "error" | "warning") => issues.filter((issue) => issue.severity === severity).map((issue) => issue.code);

const SHARED_EVENTS = new Set(["PRO001", "PRO002", "PRO003"]);
const TERMINAL_EVENTS = ["FIN003"];
const REGIONS = ["region.aoko", "region.shionagi", "region.shirashio", "region.setsurei", "region.suishin"];

function realInput(): StoryContentInput {
  const events = load<{ initialEventId: string; events: StoryEventRecord[] }>("../../data/events/story-events.json");
  const dialogues = load<{ dialogues: DialogueDefinition[] }>("../../data/dialogues/story-dialogues.json");
  const characters = load<{ characters: Array<{ id: string }> }>("../../data/dialogues/story-characters.json");
  const assets = load<{ assets: Array<{ id: string }> }>("../../data/assets/asset-manifest.json");
  const effects = load<{ assets: Array<{ id: string; depends_on?: string[] }> }>("../../data/assets/expression-effects-manifest.json");
  const regions = load<{ regions: Array<{ id: string }> }>("../../data/regions/story-regions.json");
  const ingredientsCatalog = load<{ ingredients: Array<{ id: string }> }>("../../data/ingredients/catalog.prototype.json");
  const ingredientsStory = load<{ items: Array<{ id: string }> }>("../../data/ingredients/story-unlock-ingredients.json");
  const techniquesCatalog = load<{ techniques: Array<{ id: string }> }>("../../data/techniques/catalog.prototype.json");
  const techniquesStory = load<{ techniques: Array<{ id: string }> }>("../../data/techniques/story-unlock-techniques.json");
  const locales = ["contest", "cooking-prototype", "story", "ui"].reduce(
    (merged, file) => ({
      en: { ...merged.en, ...load(`../../locales/en/${file}.json`) },
      ja: { ...merged.ja, ...load(`../../locales/ja/${file}.json`) },
    }),
    { en: {} as Record<string, string>, ja: {} as Record<string, string> },
  );
  return {
    initialEventId: events.initialEventId,
    events: events.events,
    dialogues: dialogues.dialogues,
    speakerIds: new Set(["narrator", ...characters.characters.map((character) => character.id)]),
    expressionAssetIds: new Set(assets.assets.map((asset) => asset.id).filter((id) => /^CH\d{3}$/.test(id))),
    effectAssetIds: new Set(effects.assets.map((asset) => asset.id)),
    effectExpressionDependencies: new Map(effects.assets.map((asset) => [asset.id, asset.depends_on ?? []])),
    regionIds: new Set(regions.regions.map((region) => region.id)),
    ingredientIds: new Set([...ingredientsCatalog.ingredients, ...ingredientsStory.items].map((item) => item.id)),
    techniqueIds: new Set([...techniquesCatalog.techniques, ...techniquesStory.techniques].map((item) => item.id)),
    assetCueIds: new Set(assets.assets.map((asset) => asset.id)),
    locales,
  };
}

describe("QA01 story content lint on the shipped story data", () => {
  it("has no errors, and warnings are limited to the documented known findings", () => {
    const issues = lintStoryContent(realInput());
    expect(errorsOf(issues)).toEqual([]);
    // Known, documented findings (not silently suppressed; a new warning fails this test):
    //  - EFX005 is authored for CH005 in the effect manifest but used on a CH004 line in PRO001.
    //  - Optional hub events depend on other regions (see the region-gating test below).
    const warnings = issues.filter((issue) => issue.severity === "warning");
    expect(warnings.every((issue) => issue.code === "effect_expression_mismatch")).toBe(true);
    expect(warnings.every((issue) => issue.message === "EFX005 is authored for CH005 but the line shows CH004")).toBe(true);
    expect(warnings.map((issue) => issue.path).sort()).toEqual([
      "dialogues[dialogue.FIN001].nodes[l2]",
      "dialogues[dialogue.HA001].nodes[l2]",
      "dialogues[dialogue.PRO001].nodes[l4]",
      "dialogues[dialogue.SE002].nodes[l2]",
      "dialogues[dialogue.SEA001].nodes[l2]",
      "dialogues[dialogue.SEA002].nodes[l2]",
      "dialogues[dialogue.SEA003].nodes[l2]",
      "dialogues[dialogue.SEA004].nodes[l2]",
      "dialogues[dialogue.SEA005].nodes[l2]",
      "dialogues[dialogue.SIDE001].nodes[l2]",
      "dialogues[dialogue.SIDE005].nodes[l2]",
      "dialogues[dialogue.TB002].nodes[l1]",
    ]);
  });

  it("keeps the 36 events and 36 dialogues in one-to-one correspondence", () => {
    const input = realInput();
    expect(input.events).toHaveLength(36);
    expect(input.dialogues.length).toBeGreaterThanOrEqual(36);
    for (const event of input.events) {
      const dialogue = input.dialogues.find((candidate) => candidate.id === event.dialogueId);
      if (event.dialogueId !== undefined) expect(dialogue?.eventId, event.id).toBe(event.id);
    }
  });

  it("finds no soft-locked event from an empty save", () => {
    const input = realInput();
    const sim = simulateRegionVisits(input.events, REGIONS, SHARED_EVENTS);
    expect(sim.final.size).toBe(input.events.length);
  });
});

describe("QA01 five-region order independence (any visiting order)", () => {
  it("every region is self-completable after the prologue, for all 120 visiting orders", () => {
    const events = realInput().events;
    const byId = new Map(events.map((event) => [event.id, event]));
    // Events that are gated only by their own region plus the prologue.
    const selfOnly = (regionId: string) => events.filter((event) => {
      if (event.regionId !== regionId || SHARED_EVENTS.has(event.id)) return false;
      const closure = [...(function collect(id: string, seen = new Set<string>()): Set<string> {
        for (const req of byId.get(id)?.requiresCompleted ?? []) if (!seen.has(req)) { seen.add(req); collect(req, seen); }
        return seen;
      })(event.id)];
      return closure.every((id) => SHARED_EVENTS.has(id) || byId.get(id)?.regionId === regionId);
    }).map((event) => event.id);

    for (const order of permutations(REGIONS)) {
      const sim = simulateRegionVisits(events, order, SHARED_EVENTS);
      order.forEach((regionId, index) => {
        for (const id of selfOnly(regionId)) expect(sim.afterEachVisit[index]!.has(id), `${id} after ${regionId}`).toBe(true);
      });
      expect(sim.final.size).toBe(events.length);
    }
  });

  it("reports only the optional cross-region links, with no progression-critical cross-region dependency", () => {
    const issues = lintStoryRegionGating(realInput().events, { sharedEventIds: SHARED_EVENTS, terminalEventIds: TERMINAL_EVENTS });
    expect(errorsOf(issues)).toEqual([]);
    expect(issues.map((issue) => issue.path).sort()).toEqual([
      "events[COOK001]",
      "events[COOK002]",
      "events[COOK003]",
      "events[REL002]",
      "events[REL003]",
      "events[REL005]",
      "events[SEA005]",
    ]);
  });
});

describe("QA01 story lint detects seeded defects", () => {
  const mutate = (change: (input: StoryContentInput) => void): QaIssue[] => {
    const input = realInput();
    change(input);
    return lintStoryContent(input);
  };

  it("flags a dangling dialogue target", () => {
    const issues = mutate((input) => {
      const node = input.dialogues[0]!.nodes.find((candidate) => candidate.id === "l1") as { next: string };
      node.next = "missing_node";
    });
    expect(codes(issues, "error")).toContain("dialogue_dangling_target");
  });

  it("flags a dialogue loop that can never reach end (soft-lock)", () => {
    const issues = mutate((input) => {
      const dialogue = input.dialogues.find((candidate) => candidate.id === "dialogue.PRO001")!;
      (dialogue.nodes.find((node) => node.id === "l4") as { next: string }).next = "l3";
    });
    // l1 and l2 lead into the loop, so they can never reach end either.
    expect(issues.filter((issue) => issue.code === "dialogue_softlock").map((issue) => issue.path)).toEqual([
      "dialogues[dialogue.PRO001].nodes[l1]",
      "dialogues[dialogue.PRO001].nodes[l2]",
      "dialogues[dialogue.PRO001].nodes[l3]",
      "dialogues[dialogue.PRO001].nodes[l4]",
    ]);
  });

  it("flags an event requirement cycle and the resulting never-completable events", () => {
    const issues = mutate((input) => {
      input.events.find((event) => event.id === "PRO001")!.requiresCompleted = ["PRO003"];
    });
    expect(codes(issues, "error")).toEqual(expect.arrayContaining(["event_requirement_cycle", "initial_event_has_requirements", "event_never_completable"]));
  });

  it("flags missing English text for a referenced key", () => {
    const issues = mutate((input) => {
      delete (input.locales!.en as Record<string, string>)["story.PRO001.l1"];
    });
    expect(issues).toEqual(expect.arrayContaining([expect.objectContaining({ code: "missing_translation", path: "dialogues[dialogue.PRO001].nodes[l1]" })]));
  });

  it("flags an undeclared speaker and an unknown character expression", () => {
    const issues = mutate((input) => {
      const node = input.dialogues[0]!.nodes.find((candidate) => candidate.id === "l2") as { speakerId: string; expressionId?: string };
      node.speakerId = "ghost";
      node.expressionId = "CH999";
    });
    expect(codes(issues, "error")).toEqual(expect.arrayContaining(["unknown_speaker", "unknown_expression_asset"]));
  });

  it("flags unknown reward targets and missing asset cues", () => {
    const issues = mutate((input) => {
      input.events[0]!.rewards = [{ kind: "unlockIngredient", id: "ingredient.nonexistent" }];
      input.events[0]!.assetCues = ["BG999"];
    });
    expect(codes(issues, "error")).toEqual(expect.arrayContaining(["unknown_reward_ingredient", "unknown_asset_cue"]));
  });
});

describe("QA01 i18n lint", () => {
  it("passes for the shipped locales", () => {
    const en = { ...load("../../locales/en/story.json"), ...load("../../locales/en/ui.json"), ...load("../../locales/en/contest.json"), ...load("../../locales/en/cooking-prototype.json") };
    const ja = { ...load("../../locales/ja/story.json"), ...load("../../locales/ja/ui.json"), ...load("../../locales/ja/contest.json"), ...load("../../locales/ja/cooking-prototype.json") };
    expect(errorsOf(lintLocalePair(en, ja, "all"))).toEqual([]);
  });

  it("catches placeholder drift, Japanese left in English, and empty values", () => {
    const issues = lintLocalePair({ "ui.a": "Hello {name}", "ui.b": "漢字が残る", "ui.c": "" }, { "ui.a": "こんにちは {player}", "ui.b": "ok", "ui.c": "x" }, "t");
    expect(codes(issues, "error")).toEqual(expect.arrayContaining(["placeholder_mismatch", "japanese_in_en", "empty_en_value"]));
  });

  it("catches a key that exists only in one language", () => {
    const issues = lintLocalePair({ "ui.only_en": "x" }, { "ui.only_ja": "y" }, "t");
    expect(codes(issues, "error")).toEqual(expect.arrayContaining(["missing_ja_key", "missing_en_key"]));
  });
});

describe("QA01 EFX/CH correspondence and reduced-motion fallback", () => {
  const effects = load<{ assets: Array<{ id: string; static_fallback?: string; animation?: { frame_count?: number }; attachment?: { anchor_type?: string }; depends_on?: string[] }> }>("../../data/assets/expression-effects-manifest.json").assets;
  const assetIds = new Set(load<{ assets: Array<{ id: string }> }>("../../data/assets/asset-manifest.json").assets.map((asset) => asset.id));

  it("passes for all 24 shipped effects", () => {
    expect(effects).toHaveLength(24);
    expect(errorsOf(lintEffectManifest(effects, assetIds))).toEqual([]);
  });

  it("flags a missing static fallback, an unsupported anchor, and an unknown character dependency", () => {
    const broken = structuredClone(effects);
    delete broken[0]!.static_fallback;
    broken[1]!.attachment = { anchor_type: "nose" };
    broken[2]!.depends_on = ["CH999"];
    expect(codes(lintEffectManifest(broken, assetIds), "error")).toEqual(
      expect.arrayContaining(["missing_reduced_motion_fallback", "unknown_anchor", "unknown_character_dependency"]),
    );
  });
});
