import { describe, expect, it } from "vitest";
import { GameViewport } from "../../src/ui/layout/game-viewport.js";
import { PortraitCatalog } from "../../src/ui/dialogue/portraits/portrait-catalog.js";
import { PortraitController, defaultPortraitFrames } from "../../src/ui/dialogue/portraits/portrait-controller.js";
import type { LocalAnchorMap } from "../../src/systems/animation/anchors/anchor-resolver.js";

const catalog = PortraitCatalog.fromData(
  {
    characters: [
      { id: "koharu", portraitAssetId: "CH001" },
      { id: "zunko", portraitAssetId: "CH015", expressionAssetId: "CH016", voiceProfileId: "voice.zunko" },
      { id: "one", portraitAssetId: "CH017", expressionAssetId: "CH045", voiceProfileId: "voice.one" },
      { id: "narrator", type: "narration_only", portraitAssetId: null },
    ],
    legacySpeakerIdMigration: { gen: "zunko" },
  },
  { voices: [{ id: "voice.zunko", characterId: "zunko" }, { id: "voice.one", characterId: "one" }] },
);

const localAnchors: LocalAnchorMap = {
  head_top: { x: 0.5, y: 0.1 },
  temple_left: { x: 0.3, y: 0.25 },
  temple_right: { x: 0.7, y: 0.25 },
  eye_left: { x: 0.4, y: 0.3 },
  eye_right: { x: 0.6, y: 0.3 },
};

function controller() {
  return new PortraitController({
    catalog,
    frames: defaultPortraitFrames(),
    localAnchors: (portraitId) => (portraitId === "CH001" || portraitId === "CH015" ? localAnchors : undefined),
  });
}

describe("PortraitController speaker placement and highlight", () => {
  it("shows the speaker on the requested side and highlights only that speaker", () => {
    const portraits = controller();
    expect(portraits.speak("koharu", "left", "CH003")).toMatchObject({ ok: true, kind: "character", expressionFallback: false });
    const result = portraits.speak("zunko", "right", "CH016");
    expect(result).toMatchObject({ ok: true, kind: "character" });
    expect(portraits.slot("zunko")).toMatchObject({ side: "right", portraitId: "CH015", expressionId: "CH016", speaking: true, mirrored: true });
    expect(portraits.slot("koharu")).toMatchObject({ side: "left", expressionId: "CH003", speaking: false, mirrored: false });
  });

  it("clears the speaking flag for narration without hiding anyone", () => {
    const portraits = controller();
    portraits.speak("koharu", "left");
    expect(portraits.speak("narrator", "left")).toEqual({ ok: true, kind: "narration" });
    expect(portraits.slot("koharu")?.speaking).toBe(false);
  });

  it("replaces whoever stood on the same side and moves a character that was on the other side", () => {
    const portraits = controller();
    portraits.speak("koharu", "left");
    portraits.speak("zunko", "right");
    portraits.speak("one", "right");
    expect(portraits.slot("zunko")).toBeUndefined();
    expect(portraits.slot("one")?.side).toBe("right");
    portraits.speak("koharu", "right");
    expect(portraits.slot("one")).toBeUndefined();
    expect(portraits.slots().map((slot) => slot.characterId)).toEqual(["koharu"]);
  });

  it("returns a structured failure for legacy and unknown speakers and changes nothing", () => {
    const portraits = controller();
    portraits.speak("koharu", "left");
    expect(portraits.speak("gen", "right")).toEqual({ ok: false, reason: "legacy_speaker_id", replacementId: "zunko" });
    expect(portraits.speak("nobody", "right")).toEqual({ ok: false, reason: "unknown_speaker" });
    expect(portraits.slots().map((slot) => slot.characterId)).toEqual(["koharu"]);
    expect(portraits.slot("koharu")?.speaking).toBe(true);
  });

  it("reports an expression fallback to the default when the requested face is unknown", () => {
    const portraits = controller();
    expect(portraits.speak("one", "left", "CH999")).toMatchObject({ ok: true, expressionFallback: true });
    expect(portraits.slot("one")?.expressionId).toBe("CH017");
  });
});

describe("PortraitController expression generations", () => {
  it("applies a requested expression only when it is committed", () => {
    const portraits = controller();
    portraits.speak("koharu", "left", "CH002");
    const ticket = portraits.setExpression("koharu", "CH004");
    expect(ticket).toBeDefined();
    expect(portraits.slot("koharu")?.expressionId).toBe("CH002");
    expect(portraits.commitExpression(ticket!)).toBe(true);
    expect(portraits.slot("koharu")?.expressionId).toBe("CH004");
  });

  it("drops an older ticket when a newer expression request is made, even if it arrives late", () => {
    const portraits = controller();
    portraits.speak("koharu", "left", "CH002");
    const slow = portraits.setExpression("koharu", "CH003")!;
    const fast = portraits.setExpression("koharu", "CH009")!;
    expect(portraits.commitExpression(fast)).toBe(true);
    expect(portraits.commitExpression(slow)).toBe(false);
    expect(portraits.slot("koharu")?.expressionId).toBe("CH009");
  });

  it("cancelling leaves the committed expression alone and invalidates pending tickets", () => {
    const portraits = controller();
    portraits.speak("koharu", "left", "CH002");
    const pending = portraits.setExpression("koharu", "CH007")!;
    portraits.cancelExpression("koharu");
    expect(portraits.slot("koharu")?.expressionId).toBe("CH002");
    expect(portraits.commitExpression(pending)).toBe(false);
    expect(portraits.slot("koharu")?.expressionId).toBe("CH002");
  });

  it("a speak or hide after a request makes that request stale", () => {
    const portraits = controller();
    portraits.speak("zunko", "right");
    const ticket = portraits.setExpression("zunko", "CH016")!;
    portraits.speak("zunko", "right", "CH015");
    expect(portraits.commitExpression(ticket)).toBe(false);

    const second = portraits.setExpression("zunko", "CH016")!;
    portraits.hide("zunko");
    expect(portraits.commitExpression(second)).toBe(false);
  });

  it("does not show an expression for a character that is not visible", () => {
    const portraits = controller();
    expect(portraits.setExpression("one", "CH045")).toBeUndefined();
  });

  it("falls back to the default expression in a ticket when the requested one is unknown", () => {
    const portraits = controller();
    portraits.speak("one", "left");
    const ticket = portraits.setExpression("one", "CH046")!;
    expect(ticket).toMatchObject({ expressionId: "CH017", expressionFallback: true });
    portraits.commitExpression(ticket);
    expect(portraits.slot("one")?.expressionId).toBe("CH017");
  });
});

describe("PortraitController anchors", () => {
  it("resolves head_top and temple markers in logical px, with left/right labels kept when mirrored", () => {
    const portraits = controller();
    portraits.speak("koharu", "left");
    const frame = defaultPortraitFrames().left;
    expect(portraits.anchorPoint("koharu", "head_top")).toEqual({
      x: frame.x + 0.5 * frame.width,
      y: frame.y + 0.1 * frame.height,
    });

    portraits.speak("zunko", "right");
    const rightFrame = defaultPortraitFrames().right;
    // Right side is mirrored, so local temple_left (x=0.3) appears on the right of the sprite.
    expect(portraits.anchorPoint("zunko", "temple_left")).toEqual({
      x: rightFrame.x + (1 - 0.3) * rightFrame.width,
      y: rightFrame.y + 0.25 * rightFrame.height,
    });
  });

  it("returns eye corners as two points and null when the marker set is missing", () => {
    const portraits = controller();
    portraits.speak("koharu", "left");
    expect(portraits.anchorPoint("koharu", "eye_corners")).toMatchObject({ left: expect.any(Object), right: expect.any(Object) });
    portraits.speak("one", "right");
    expect(portraits.anchorPoint("one", "head_top")).toBeNull();
    expect(portraits.anchorPoint("nobody", "head_top")).toBeNull();
  });

  it("keeps the same normalized point on the sprite after the window is resized", () => {
    const viewport = new GameViewport();
    const portraits = controller();
    portraits.speak("koharu", "left");
    const logical = portraits.anchorPoint("koharu", "head_top")!;
    if (!("x" in logical)) throw new Error("expected a single point");

    const frame = defaultPortraitFrames().left;
    const normalizedAt = (window: { width: number; height: number }) => {
      const layout = viewport.layout(window);
      const screen = viewport.logicalToWindow(logical, layout);
      const rect = viewport.logicalRectToScreen(frame, layout);
      return { u: (screen.x - rect.left) / rect.width, v: (screen.y - rect.top) / rect.height };
    };
    const small = normalizedAt({ width: 1280, height: 720 });
    const large = normalizedAt({ width: 1920, height: 1080 });
    const letterboxed = normalizedAt({ width: 1600, height: 1000 });
    expect(small.u).toBeCloseTo(0.5, 10);
    expect(small.v).toBeCloseTo(0.1, 10);
    expect(large.u).toBeCloseTo(0.5, 10);
    expect(large.v).toBeCloseTo(0.1, 10);
    expect(letterboxed.u).toBeCloseTo(0.5, 10);
    expect(letterboxed.v).toBeCloseTo(0.1, 10);
  });
});
