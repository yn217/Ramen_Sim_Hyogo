import type { ViewportRect } from "../../systems/plating/geometry/coordinate-transform.js";

/**
 * RENDER02 GameViewport.
 *
 * Maps a fixed logical canvas (default 1920x1080, 16:9) into a window. Window
 * coordinates are in CSS px relative to the container's top-left corner; the
 * caller subtracts its own page offset before calling windowToLogical.
 *
 * Rules:
 * - Uniform scale = fit into the window minus safe-area insets, preserving 16:9.
 *   Leftover space is letterboxed (centered).
 * - Scale never drops below minWindow.width / logicalWidth (default 1280/1920 = 2/3),
 *   so 1280x720 is the smallest fully-fitting window. A smaller window gets
 *   `overflow: true`, the content keeps the minimum scale, and the scene should
 *   allow scrolling rather than shrinking text further.
 * - Logical rects convert to ViewportRect (window px) in the same shape that
 *   plating's screenToVesselPoint consumes, so both use one transform.
 */

export interface WindowSize {
  readonly width: number;
  readonly height: number;
}

export interface Insets {
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
  readonly left: number;
}

export interface LogicalPoint {
  readonly x: number;
  readonly y: number;
}

export interface LogicalRect {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

export interface GameViewportOptions {
  readonly logicalWidth?: number;
  readonly logicalHeight?: number;
  /** Smallest window that shows the whole canvas at minimum scale. Default 1280x720. */
  readonly minWindow?: WindowSize;
  /** Logical-space margins that text and mandatory buttons must stay inside. Default 5% horizontal, 5% vertical. */
  readonly textSafeInset?: Insets;
}

export interface ViewportLayout {
  /** Window px per logical px. */
  readonly scale: number;
  /** Where the logical canvas sits in the window, in window px. */
  readonly contentRect: ViewportRect;
  /** Safe area inside the logical canvas where text and required controls go. */
  readonly textSafeRect: LogicalRect;
  /** True when the window is below minWindow and the content exceeds the window. Allow scrolling. */
  readonly overflow: boolean;
  /** Window px space left outside the canvas, used to paint letterbox bars. */
  readonly letterbox: { readonly left: number; readonly right: number; readonly top: number; readonly bottom: number };
}

const ZERO_INSETS: Insets = { top: 0, right: 0, bottom: 0, left: 0 };

function validateInsets(insets: Insets): void {
  if (![insets.top, insets.right, insets.bottom, insets.left].every((value) => Number.isFinite(value) && value >= 0)) {
    throw new RangeError("invalid_viewport_insets");
  }
}

export class GameViewport {
  readonly logicalWidth: number;
  readonly logicalHeight: number;
  readonly minWindow: WindowSize;
  readonly textSafeInset: Insets;
  private readonly minScale: number;

  constructor(options: GameViewportOptions = {}) {
    this.logicalWidth = options.logicalWidth ?? 1920;
    this.logicalHeight = options.logicalHeight ?? 1080;
    this.minWindow = options.minWindow ?? { width: 1280, height: 720 };
    this.textSafeInset = options.textSafeInset ?? { top: 54, right: 96, bottom: 54, left: 96 };
    if (![this.logicalWidth, this.logicalHeight, this.minWindow.width, this.minWindow.height].every((value) => Number.isFinite(value) && value > 0)) {
      throw new RangeError("invalid_viewport_size");
    }
    // 16:9 canvas only. Non-16:9 logical sizes would break the letterbox rule.
    if (this.logicalWidth * 9 !== this.logicalHeight * 16) throw new RangeError("logical_canvas_must_be_16_9");
    validateInsets(this.textSafeInset);
    this.minScale = Math.min(this.minWindow.width / this.logicalWidth, this.minWindow.height / this.logicalHeight);
  }

  layout(window: WindowSize, safeAreaInsets: Insets = ZERO_INSETS): ViewportLayout {
    if (!Number.isFinite(window.width) || !Number.isFinite(window.height) || window.width <= 0 || window.height <= 0) {
      throw new RangeError("invalid_window_size");
    }
    validateInsets(safeAreaInsets);

    const usableWidth = window.width - safeAreaInsets.left - safeAreaInsets.right;
    const usableHeight = window.height - safeAreaInsets.top - safeAreaInsets.bottom;
    if (usableWidth <= 0 || usableHeight <= 0) throw new RangeError("safe_area_exceeds_window");

    const fitScale = Math.min(usableWidth / this.logicalWidth, usableHeight / this.logicalHeight);
    const overflow = fitScale < this.minScale;
    const scale = overflow ? this.minScale : fitScale;

    const width = this.logicalWidth * scale;
    const height = this.logicalHeight * scale;
    // Centered when it fits. When it overflows, pin to the top-left of the usable area so the scroll origin is predictable.
    const left = overflow ? safeAreaInsets.left : safeAreaInsets.left + (usableWidth - width) / 2;
    const top = overflow ? safeAreaInsets.top : safeAreaInsets.top + (usableHeight - height) / 2;

    const inset = this.textSafeInset;
    return {
      scale,
      contentRect: { left, top, width, height },
      textSafeRect: {
        x: inset.left,
        y: inset.top,
        width: this.logicalWidth - inset.left - inset.right,
        height: this.logicalHeight - inset.top - inset.bottom,
      },
      overflow,
      letterbox: {
        left: Math.max(0, left),
        right: Math.max(0, window.width - (left + width)),
        top: Math.max(0, top),
        bottom: Math.max(0, window.height - (top + height)),
      },
    };
  }

  /** Window px to logical px. Works outside the canvas too (no clamping), so drags that leave the canvas stay continuous. */
  windowToLogical(point: LogicalPoint, layout: ViewportLayout): LogicalPoint {
    return {
      x: (point.x - layout.contentRect.left) / layout.scale,
      y: (point.y - layout.contentRect.top) / layout.scale,
    };
  }

  logicalToWindow(point: LogicalPoint, layout: ViewportLayout): LogicalPoint {
    return {
      x: layout.contentRect.left + point.x * layout.scale,
      y: layout.contentRect.top + point.y * layout.scale,
    };
  }

  /** Converts a logical rectangle (e.g. the vessel canvas) into a window-px ViewportRect for plating's coordinate transform. */
  logicalRectToScreen(rect: LogicalRect, layout: ViewportLayout): ViewportRect {
    const origin = this.logicalToWindow({ x: rect.x, y: rect.y }, layout);
    return {
      left: origin.x,
      top: origin.y,
      width: rect.width * layout.scale,
      height: rect.height * layout.scale,
    };
  }

  /** Pointer movement in window px to logical px. Drag deltas must use this, not raw pixels, so 1280x720 and 1920x1080 move items the same distance. */
  windowDeltaToLogical(dx: number, dy: number, layout: ViewportLayout): LogicalPoint {
    return { x: dx / layout.scale, y: dy / layout.scale };
  }
}
