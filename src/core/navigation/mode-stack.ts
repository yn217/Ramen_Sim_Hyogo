/**
 * CORE02 ModeStack: modal and overlay layers above the current scene.
 *
 * Pointer rules are encoded in the types:
 * - A modal must declare `backdrop: "opaque"`. It is the only kind that
 *   blocks pointer input to the layers below it.
 * - An overlay must declare `pointer: "passthrough"`. Decorative layers such as
 *   dish effects or emotion effects can never capture pointer events, so a
 *   transparent full-screen overlay cannot steal clicks.
 *
 * Only the topmost modal receives pointer input. If no modal is open, the scene
 * receives pointer input. Layers are removed in LIFO order.
 */

export interface ModalLayerSpec {
  readonly kind: "modal";
  readonly id: string;
  readonly backdrop: "opaque";
}

export interface OverlayLayerSpec {
  readonly kind: "overlay";
  readonly id: string;
  readonly pointer: "passthrough";
}

export type LayerSpec = ModalLayerSpec | OverlayLayerSpec;

export type ModeStackErrorCode = "duplicate_layer" | "empty_layer_id" | "not_top_layer" | "unknown_layer";

export type ModeStackResult = { ok: true } | { ok: false; code: ModeStackErrorCode };

/** Where pointer input goes right now. Overlays never appear as a target. */
export type PointerRoute =
  | { target: "scene" }
  | { target: "modal"; layerId: string };

export interface ModeStack {
  push(layer: LayerSpec): ModeStackResult;
  /** Removes the top layer only. Lower layers cannot be removed out of order. */
  pop(layerId: string): ModeStackResult;
  /** Removes all layers (for example when the scene changes). */
  clear(): void;
  readonly layers: readonly LayerSpec[];
  readonly top: LayerSpec | undefined;
  readonly topModal: ModalLayerSpec | undefined;
  readonly hasModal: boolean;
  routePointer(): PointerRoute;
  /** True when the scene below may not receive pointer input. */
  readonly sceneInputBlocked: boolean;
}

export function createModeStack(): ModeStack {
  const stack: LayerSpec[] = [];
  const copyLayer = (layer: LayerSpec): LayerSpec => ({ ...layer });

  const topModalIndex = (): number => {
    for (let i = stack.length - 1; i >= 0; i--) {
      if (stack[i]!.kind === "modal") return i;
    }
    return -1;
  };

  return {
    push(layer) {
      const ownedLayer = copyLayer(layer);
      if (!ownedLayer.id) return { ok: false, code: "empty_layer_id" };
      if (stack.some((existing) => existing.id === ownedLayer.id)) return { ok: false, code: "duplicate_layer" };
      stack.push(ownedLayer);
      return { ok: true };
    },

    pop(layerId) {
      const top = stack[stack.length - 1];
      if (!top) return { ok: false, code: "unknown_layer" };
      if (top.id !== layerId) {
        return stack.some((layer) => layer.id === layerId)
          ? { ok: false, code: "not_top_layer" }
          : { ok: false, code: "unknown_layer" };
      }
      stack.pop();
      return { ok: true };
    },

    clear() {
      stack.length = 0;
    },

    get layers() { return stack.map(copyLayer); },
    get top() {
      const layer = stack[stack.length - 1];
      return layer ? copyLayer(layer) : undefined;
    },
    get topModal() {
      const index = topModalIndex();
      return index < 0 ? undefined : (copyLayer(stack[index]!) as ModalLayerSpec);
    },
    get hasModal() { return topModalIndex() >= 0; },
    get sceneInputBlocked() { return topModalIndex() >= 0; },

    routePointer(): PointerRoute {
      const index = topModalIndex();
      if (index < 0) return { target: "scene" };
      return { target: "modal", layerId: stack[index]!.id };
    },
  };
}
