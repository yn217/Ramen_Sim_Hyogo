import { describe, expect, it } from "vitest";
import { beginPointerDrag, type DragPlacement, type DraggableSlot } from "../../src/systems/plating/interaction/pointer-drag.js";
import type { EllipseMask } from "../../src/systems/plating/geometry/ellipse-mask.js";
import { containsNormalizedMaskPoint } from "../../src/systems/plating/geometry/normalized-mask.js";

const mask: EllipseMask = { center: { x: 0.5, y: 0.5 }, radii: { x: 0.4, y: 0.3 } };
const initial: DragPlacement = { x: 0.4, y: 0.45, rotationDeg: 27, scale: 1.25, locked: false };
const slot: DraggableSlot = { slotId: 4, placement: initial };

describe("PLATE04 pointer drag gesture", () => {
  it("preserves the pointer-down offset without a jump and leaves source state untouched", () => {
    const source = structuredClone(slot);
    const start = beginPointerDrag(source, { x: 0.38, y: 0.43 });
    expect(start.accepted).toBe(true);
    if (!start.accepted) return;

    expect(start.gesture.move({ x: 0.38, y: 0.43 }, mask)).toEqual(initial);
    expect(start.gesture.move({ x: 0.48, y: 0.53 }, mask)).toEqual({ ...initial, x: 0.5, y: 0.55 });
    expect(source).toEqual(slot);
  });

  it("returns a candidate on release and the original placement on cancel", () => {
    const released = beginPointerDrag(slot, { x: 0.4, y: 0.45 });
    if (!released.accepted) throw new Error("gesture should start");
    released.gesture.move({ x: 0.42, y: 0.47 }, mask);
    expect(released.gesture.release(mask)).toEqual({
      accepted: true,
      slotId: 4,
      candidate: { ...initial, x: 0.42, y: 0.47 },
    });
    expect(slot.placement).toEqual(initial);

    const cancelled = beginPointerDrag(slot, { x: 0.4, y: 0.45 });
    if (!cancelled.accepted) throw new Error("gesture should start");
    cancelled.gesture.move({ x: 0.7, y: 0.7 }, mask);
    expect(cancelled.gesture.cancel()).toEqual(initial);
    expect(slot.placement).toEqual(initial);
  });

  it("rejects locked slots before starting a gesture", () => {
    expect(beginPointerDrag({ ...slot, placement: { ...initial, locked: true } }, { x: 0.4, y: 0.45 }))
      .toEqual({ accepted: false, reason: "locked" });
    expect(() => beginPointerDrag({ ...slot, slotId: 12 }, { x: 0.4, y: 0.45 })).toThrow("invalid_drag_slot");
  });

  it("rejects an outside candidate and suggests the nearest ellipse boundary without clamping it", () => {
    const start = beginPointerDrag(slot, { x: 0.4, y: 0.45 });
    if (!start.accepted) throw new Error("gesture should start");
    const preview = start.gesture.move({ x: 1.2, y: 0.5 }, mask);
    expect(preview.x).toBe(1.2);
    const result = start.gesture.release(mask);
    expect(result.accepted).toBe(false);
    if (result.accepted) return;
    expect(result.candidate.x).toBe(1.2);
    expect(result.nearestBoundarySuggestion.x).toBeLessThan(1);
    expect(result.nearestBoundarySuggestion.y).toBeCloseTo(0.5);
  });

  it("converts viewport pointer coordinates through the shared transform", () => {
    const start = beginPointerDrag(slot, { x: 0.4, y: 0.45 });
    if (!start.accepted) throw new Error("gesture should start");
    expect(start.gesture.moveFromScreen({ x: 960, y: 540 }, { left: 0, top: 0, width: 1920, height: 1080 }, mask))
      .toEqual({ ...initial, x: 0.5, y: 0.5 });
  });

  it("rejects a drag ending on a transparent vessel pixel and suggests an occupied point", () => {
    const bitmap = { width: 2, height: 2, rows: ["10", "01"] };
    const bitmapSlot = { slotId: 2, placement: { x: 0.25, y: 0.25, rotationDeg: 0, scale: 1, locked: false } };
    const start = beginPointerDrag(bitmapSlot, { x: 0.25, y: 0.25 });
    if (!start.accepted) throw new Error("gesture should start");
    start.gesture.move({ x: 0.75, y: 0.25 }, bitmap);
    const release = start.gesture.release(bitmap);
    expect(release.accepted).toBe(false);
    if (release.accepted) return;
    expect(release.reason).toBe("outside_mask");
    expect(containsNormalizedMaskPoint(bitmap, release.nearestBoundarySuggestion)).toBe(true);
  });
});
