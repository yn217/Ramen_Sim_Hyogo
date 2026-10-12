import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { DialogueRunner, type DialogueDefinition } from "../../src/systems/dialogue/DialogueRunner.js";
import { EffectPolicy, type EffectRequest } from "../../src/systems/animation/policy/effect-policy.js";

// Headless scenarios for QA03 (dialogue + effect arbitration). These exercise domain state machines only;
// rendering, real input and language switching in a browser remain unverified (see report).
const load = <T = any>(path: string): T => JSON.parse(readFileSync(new URL(path, import.meta.url), "utf8")) as T;
const dialogues = load<{ dialogues: DialogueDefinition[] }>("../../data/dialogues/story-dialogues.json").dialogues;
const effectManifest = load<{ assets: Array<{ id: string; name_ja: string }> }>("../../data/assets/expression-effects-manifest.json").assets;
const effectName = (id: string) => effectManifest.find((asset) => asset.id === id)?.name_ja;

const request = (overrides: Partial<EffectRequest> & Pick<EffectRequest, "assetId">): EffectRequest => ({
  targetId: "koharu",
  priority: 1,
  ...overrides,
});

describe("QA03 headless dialogue-effect scenarios on shipped story data", () => {
  it("plays every story dialogue to its end and every line effect resolves to a known EFX", () => {
    const seenEffects = new Set<string>();
    for (const dialogue of dialogues) {
      const runner = new DialogueRunner(dialogue);
      const policy = new EffectPolicy(false);
      let view = runner.current();
      let steps = 0;
      let previous: string | undefined;
      while (view && steps <= dialogue.nodes.length) {
        if (view.type === "line" && view.effectId) {
          if (previous) policy.complete(previous);
          const decision = policy.request(request({ assetId: view.effectId, sessionId: dialogue.id, lineId: view.nodeId }));
          expect(decision.accepted, `${dialogue.id}:${view.nodeId}`).toBe(true);
          previous = decision.requestId;
          seenEffects.add(view.effectId);
        }
        view = view.type === "choice" ? runner.choose(view.options[0]!.id) : runner.advance();
        steps += 1;
      }
      expect(runner.isComplete, `${dialogue.id} did not reach end`).toBe(true);
    }
    for (const id of seenEffects) expect(effectName(id), id).toBeDefined();
  });
});

describe("QA03 effect arbitration scenarios", () => {
  it("shows a question mark and an exclamation mark in sequence, and a higher-priority reaction replaces a lower one", () => {
    const policy = new EffectPolicy();
    const question = policy.request(request({ assetId: "EFX001", priority: 1, sessionId: "s", lineId: "l1" }));
    expect(question.accepted).toBe(true);

    const equalPriority = policy.request(request({ assetId: "EFX002", priority: 1, sessionId: "s", lineId: "l2" }));
    expect(equalPriority).toMatchObject({ accepted: false, reason: "priority_not_higher" });
    expect(policy.isActive(question.requestId)).toBe(true);

    const surprise = policy.request(request({ assetId: "EFX002", priority: 2, sessionId: "s", lineId: "l2" }));
    expect(surprise).toMatchObject({ accepted: true, cancelledRequestIds: [question.requestId] });
    expect(policy.isActive(question.requestId)).toBe(false);
  });

  it("skipping a line cancels its session effects so the next line starts clean", () => {
    const policy = new EffectPolicy();
    const first = policy.request(request({ assetId: "EFX005", priority: 1, sessionId: "dlg", lineId: "l1" }));
    const cancelled = policy.cancelSession("dlg");
    expect(cancelled).toEqual([first.requestId]);
    expect(policy.activeRequests()).toEqual([]);
    const next = policy.request(request({ assetId: "EFX001", priority: 1, sessionId: "dlg", lineId: "l2" }));
    expect(next.accepted).toBe(true);
  });

  it("does not replay an effect when the same line is re-entered, but allows an explicit replay after cancel", () => {
    const policy = new EffectPolicy();
    const original = policy.request(request({ assetId: "EFX009", sessionId: "dlg", lineId: "l3" }));
    // Finished one-shot playback keeps its line identity (prevents replay on re-entry or language change).
    policy.complete(original.requestId);
    const reentry = policy.request(request({ assetId: "EFX009", sessionId: "dlg", lineId: "l3" }));
    expect(reentry).toMatchObject({ accepted: false, reason: "duplicate_line_effect" });

    // A still-active request released by cancelRequest allows a deliberate replay.
    const active = policy.request(request({ assetId: "EFX010", sessionId: "dlg", lineId: "l5" }));
    expect(policy.cancelRequest(active.requestId)).toBe(true);
    expect(policy.request(request({ assetId: "EFX010", sessionId: "dlg", lineId: "l5" })).accepted).toBe(true);
  });

  it("keeps looping effects active until they are completed or the target is cleared", () => {
    const policy = new EffectPolicy();
    const loop = policy.request(request({ assetId: "EFX013", playback: "loop", sessionId: "dlg", lineId: "l4" }));
    expect(loop.accepted).toBe(true);
    expect(policy.isActive(loop.requestId)).toBe(true);
    expect(policy.cancelTarget("koharu")).toEqual([loop.requestId]);
    expect(policy.isActive(loop.requestId)).toBe(false);
  });

  it("uses static presentation under reduced motion, reports active effects on preference change, and never blocks pointer input", () => {
    const policy = new EffectPolicy(true);
    const decision = policy.request(request({ assetId: "EFX002", sessionId: "dlg", lineId: "l1" }));
    expect(decision).toMatchObject({ presentation: "static", blocksPointer: false });
    expect(policy.setReducedMotion(false)).toEqual([decision.requestId]);
    expect(policy.setReducedMotion(false)).toEqual([]);
    expect(policy.request(request({ assetId: "EFX003", priority: 2, sessionId: "dlg", lineId: "l2" })).presentation).toBe("animated");
  });

  it("rejects malformed requests instead of accepting them", () => {
    const policy = new EffectPolicy();
    expect(() => policy.request({ assetId: " ", targetId: "koharu", priority: 1 })).toThrow("invalid_effect_request");
    expect(() => policy.request({ assetId: "EFX001", targetId: "koharu", priority: Number.NaN })).toThrow("invalid_effect_request");
    expect(() => policy.cancelSession(" ")).toThrow("invalid_effect_session_id");
  });

  it("rejects an unknown choice without moving the dialogue", () => {
    const choiceDialogue = dialogues.find((dialogue) => dialogue.nodes.some((node) => node.type === "choice"));
    expect(choiceDialogue).toBeDefined();
    const runner = new DialogueRunner(choiceDialogue!);
    while (runner.current()?.type === "line") runner.advance();
    const before = runner.current();
    expect(() => runner.choose("not_an_option")).toThrow("Unknown choice");
    expect(runner.current()).toEqual(before);
  });
});
