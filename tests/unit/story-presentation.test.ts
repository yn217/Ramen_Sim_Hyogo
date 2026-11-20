import { describe, expect, it } from "vitest";
import storyEvents from "../../data/events/story-events.json" with { type: "json" };
import presentationData from "../../data/story/event-presentation.json" with { type: "json" };
import { effectiveMode, resolveStoryPresentation, timingFor, validatePresentationData, type PresentationData } from "../../src/ui/skin/map/story-presentation.js";
import { IDLE, acceptsConversationInput, transitionReducer, type TransitionEvent, type TransitionState } from "../../src/ui/skin/map/story-transition.js";

const events = (storyEvents as { events: { id: string; chapter: string; category: string; rewards: { kind: string }[] }[] }).events;
const data = presentationData as unknown as PresentationData;

describe("story presentation resolution (#42)", () => {
  it("the shipped data only references real events and known modes/presets", () => {
    expect(validatePresentationData(data, events.map((e) => e.id))).toEqual([]);
  });
  it("covers the three required example scenes: portrait, cut-in and full-screen CG", () => {
    const modes = new Set(events.map((e) => resolveStoryPresentation(e).mode));
    expect(modes).toEqual(new Set(["portrait", "cutin", "fullscreen_cg"]));
  });
  it("plain events and unknown ids fall back to the portrait conversation", () => {
    expect(resolveStoryPresentation({ id: "NOPE" })).toEqual({ mode: "portrait", preset: "dialogue" });
    const side = events.find((e) => e.category === "side")!;
    expect(resolveStoryPresentation(side).mode).toBe("portrait");
  });
  it("garbage in the data degrades instead of throwing", () => {
    const broken = { version: "x", default: { mode: "bogus", preset: "nope" }, rules: [{ when: {}, use: { mode: "also-bogus" } }], byEvent: { A: { preset: "???" } } } as unknown as PresentationData;
    expect(resolveStoryPresentation({ id: "A" }, broken)).toEqual({ mode: "portrait", preset: "dialogue" });
    expect(validatePresentationData(broken, ["B"]).length).toBeGreaterThan(2);
  });
  it("a per-event entry overrides the chapter rule", () => {
    const custom: PresentationData = { ...data, byEvent: { X: { mode: "portrait", preset: "dramatic" } } };
    expect(resolveStoryPresentation({ id: "X", chapter: "finale" }, custom)).toMatchObject({ mode: "portrait", preset: "dramatic" });
  });
  it("a full-screen CG without a delivered illustration falls back to portrait", () => {
    const cg = { mode: "fullscreen_cg" as const, preset: "chapter_cg" as const, illustrationAssetId: "CG001" };
    expect(effectiveMode(cg, () => false)).toBe("portrait");
    expect(effectiveMode({ ...cg, illustrationAssetId: null }, () => true)).toBe("portrait");
    expect(effectiveMode(cg, () => true)).toBe("fullscreen_cg");
  });
  it("reduced motion removes every wait", () => {
    for (const preset of ["dialogue", "discovery", "dramatic", "chapter_cg", "minigame"] as const) {
      expect(timingFor(preset, true)).toEqual({ coverMs: 0, cardMs: 0, revealMs: 0, card: false });
    }
  });
});

describe("story transition reducer (#41)", () => {
  const run = (events: TransitionEvent[], from: TransitionState = IDLE) => events.reduce(transitionReducer, from);
  it("walks the full sequence and only then accepts conversation input", () => {
    const phases: string[] = [];
    let s = transitionReducer(IDLE, { type: "start", runId: 1 });
    phases.push(s.phase);
    for (const e of [{ type: "preloaded", runId: 1 }, { type: "coverDone", runId: 1, hasCard: true }, { type: "cardDone", runId: 1 }, { type: "revealDone", runId: 1 }] as const) { s = transitionReducer(s, e); phases.push(s.phase); }
    expect(phases).toEqual(["preloading", "covering", "scene-switch", "revealing", "interactive"]);
    expect(phases.filter((p) => acceptsConversationInput(p as never))).toEqual(["interactive"]);
  });
  it("skips the card when the preset has none", () => {
    expect(run([{ type: "start", runId: 1 }, { type: "preloaded", runId: 1 }, { type: "coverDone", runId: 1, hasCard: false }]).phase).toBe("revealing");
  });
  it("skip from any phase lands on interactive, repeatedly and harmlessly", () => {
    for (const upTo of [1, 2, 3, 4]) {
      const steps: TransitionEvent[] = [{ type: "start", runId: 1 }, { type: "preloaded", runId: 1 }, { type: "coverDone", runId: 1, hasCard: true }, { type: "cardDone", runId: 1 }].slice(0, upTo) as TransitionEvent[];
      const s = run([...steps, { type: "skip", runId: 1 }, { type: "skip", runId: 1 }]);
      expect(s.phase).toBe("interactive");
    }
  });
  it("ignores stale events from an earlier run and out-of-order events", () => {
    const s = run([{ type: "start", runId: 2 }, { type: "preloaded", runId: 1 }, { type: "revealDone", runId: 2 }, { type: "cardDone", runId: 2 }]);
    expect(s).toEqual({ phase: "preloading", runId: 2 });
  });
  it("cancel returns to idle and later timers of that run do nothing", () => {
    const s = run([{ type: "start", runId: 1 }, { type: "cancel" }, { type: "preloaded", runId: 1 }]);
    expect(s.phase).toBe("idle");
  });
});
