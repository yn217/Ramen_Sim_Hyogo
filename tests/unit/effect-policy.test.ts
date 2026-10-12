import { describe, expect, it } from "vitest";
import { EffectPolicy, type EffectRequest } from "../../src/systems/animation/policy/effect-policy.js";

const effect = (overrides: Partial<EffectRequest> = {}): EffectRequest => ({
  assetId: "EFX002",
  targetId: "koharu",
  sessionId: "dialogue-1",
  lineId: "line-1",
  priority: 1,
  playback: "play_once",
  ...overrides,
});

describe("EffectPolicy", () => {
  it("allows one primary effect per target and only replaces it with a stronger effect", () => {
    const policy = new EffectPolicy();
    const first = policy.request(effect());
    expect(first).toMatchObject({ accepted: true, cancelledRequestIds: [], blocksPointer: false });
    expect(policy.request(effect({ assetId: "EFX004", lineId: "line-2", priority: 1 }))).toMatchObject({ accepted: false, reason: "priority_not_higher" });
    const stronger = policy.request(effect({ assetId: "EFX004", lineId: "line-2", priority: 2 }));
    expect(stronger).toMatchObject({ accepted: true, cancelledRequestIds: [first.requestId] });
    expect(policy.activeRequests().map((item) => item.request.assetId)).toEqual(["EFX004"]);
  });

  it("deduplicates an effect for the same dialogue line across language changes and after completion", () => {
    const policy = new EffectPolicy();
    const first = policy.request(effect());
    expect(policy.complete(first.requestId)).toBe(true);
    expect(policy.request(effect()).reason).toBe("duplicate_line_effect");
    expect(policy.request(effect({ lineId: "line-2" })).accepted).toBe(true);
  });

  it("allows secondary overlays alongside one primary and isolates different targets", () => {
    const policy = new EffectPolicy();
    const first = policy.request(effect());
    const overlay = policy.request(effect({ assetId: "EFX007", kind: "overlay", lineId: "line-2" }));
    const otherTarget = policy.request(effect({ targetId: "rikka", lineId: "line-3" }));
    expect(overlay.accepted).toBe(true);
    expect(otherTarget.accepted).toBe(true);
    expect(policy.activeRequests()).toHaveLength(3);
    expect(policy.activeRequests().find((item) => item.requestId === first.requestId)?.request.kind).toBe("primary");
  });

  it("cancels only the requested target/session and clears the corresponding line dedupe", () => {
    const policy = new EffectPolicy();
    const koharu = policy.request(effect());
    const otherSession = policy.request(effect({ targetId: "rikka", sessionId: "dialogue-2", lineId: "r-line" }));
    expect(policy.cancelSession("dialogue-1")).toEqual([koharu.requestId]);
    expect(policy.activeRequests().map((item) => item.requestId)).toEqual([otherSession.requestId]);
    const replayedKoharu = policy.request(effect());
    expect(replayedKoharu.accepted).toBe(true);
    expect(policy.cancelTarget("rikka")).toEqual([otherSession.requestId]);
    expect(policy.cancelTarget("koharu")).toEqual([replayedKoharu.requestId]);
    expect(policy.activeRequests()).toEqual([]);
  });

  it("switches active effects to authored static presentation for reduced motion and never captures input", () => {
    const policy = new EffectPolicy();
    const first = policy.request(effect());
    const overlay = policy.request(effect({ targetId: "dish", kind: "overlay", sessionId: "dialogue-1", lineId: "dish-line" }));
    expect(policy.setReducedMotion(true)).toEqual([first.requestId, overlay.requestId]);
    expect(policy.request(effect({ targetId: "another", sessionId: "dialogue-1", lineId: "new-line" }))).toMatchObject({ presentation: "static", blocksPointer: false });
    expect(policy.setReducedMotion(true)).toEqual([]);
    expect(policy.setReducedMotion(false)).toEqual([first.requestId, overlay.requestId, "effect-3"]);
  });

  it("rejects malformed requests without changing active effects", () => {
    const policy = new EffectPolicy();
    policy.request(effect());
    expect(() => policy.request(effect({ priority: Number.NaN }))).toThrow("invalid_effect_request");
    expect(() => policy.request(effect({ kind: "main" as never }))).toThrow("invalid_effect_request");
    expect(policy.activeRequests()).toHaveLength(1);
  });
});
