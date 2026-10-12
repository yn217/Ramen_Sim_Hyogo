export type EmotionAnchor =
  | "head_top"
  | "temple_left"
  | "temple_right"
  | "eye_corners"
  | "around_head"
  | "shoulder_right"
  | "dish_top";

export interface NormalizedAnchorPoint { x: number; y: number }
export interface AnchorViewport {
  /** Top-left of the already-scaled sprite in the caller's world coordinate system. */
  x: number;
  y: number;
  /** Rendered dimensions; callers recompute these from base size and display scale. */
  width: number;
  height: number;
  mirrored: boolean;
}
export interface AnchorOffset { x: number; y: number }
export interface WorldAnchorPoint { x: number; y: number }
export type AnchorResolution = WorldAnchorPoint | { left: WorldAnchorPoint; right: WorldAnchorPoint };
export type LocalAnchorMap = Readonly<Record<string, NormalizedAnchorPoint | undefined>>;

function validateViewport(viewport: AnchorViewport): void {
  if (!viewport || ![viewport.x, viewport.y, viewport.width, viewport.height].every(Number.isFinite) ||
    viewport.width <= 0 || viewport.height <= 0 || typeof viewport.mirrored !== "boolean") {
    throw new Error("invalid_anchor_viewport");
  }
}

function validateLocalPoint(point: NormalizedAnchorPoint): void {
  if (!point || !Number.isFinite(point.x) || !Number.isFinite(point.y) || point.x < 0 || point.x > 1 || point.y < 0 || point.y > 1) {
    throw new Error("invalid_local_anchor_point");
  }
}

/** Converts authored normalized character-local markers into world coordinates. */
export class AnchorResolver {
  resolve(
    anchor: EmotionAnchor,
    viewport: AnchorViewport,
    localAnchors: LocalAnchorMap,
    offset: AnchorOffset = { x: 0, y: 0 },
  ): AnchorResolution | null {
    validateViewport(viewport);
    if (!localAnchors || typeof localAnchors !== "object" || !offset || !Number.isFinite(offset.x) || !Number.isFinite(offset.y)) {
      throw new Error("invalid_anchor_data");
    }
    if (!["head_top", "temple_left", "temple_right", "eye_corners", "around_head", "shoulder_right", "dish_top"].includes(anchor)) {
      throw new Error("unknown_emotion_anchor");
    }

    if (anchor === "eye_corners") {
      const localLeft = localAnchors.eye_left;
      const localRight = localAnchors.eye_right;
      if (!localLeft || !localRight) return null;
      return {
        left: this.toWorld(localLeft, viewport, offset),
        right: this.toWorld(localRight, viewport, offset),
      };
    }

    const local = localAnchors[anchor];
    return local ? this.toWorld(local, viewport, offset) : null;
  }

  private toWorld(point: NormalizedAnchorPoint, viewport: AnchorViewport, offset: AnchorOffset): WorldAnchorPoint {
    validateLocalPoint(point);
    const localX = point.x + offset.x;
    const localY = point.y + offset.y;
    return {
      x: viewport.x + (viewport.mirrored ? 1 - localX : localX) * viewport.width,
      y: viewport.y + localY * viewport.height,
    };
  }
}
