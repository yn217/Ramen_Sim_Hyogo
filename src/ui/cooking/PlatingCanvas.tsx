import { useEffect, useRef, useState, type DragEvent } from "react";
import { Application, Assets, Container, Graphics, Sprite, type FederatedPointerEvent, type Texture } from "pixi.js";
import type { PrototypeRecipe, RecipeSlot } from "../../systems/cooking/prototype/index.js";
import type { DragPlacement } from "../../systems/plating/interaction/pointer-drag.js";
import type { PlatingDragRelease } from "../../core/application/prototype-plating-drag.js";
import type { EllipseMask, Point2 } from "../../systems/plating/geometry/ellipse-mask.js";
import type { ViewportRect } from "../../systems/plating/geometry/coordinate-transform.js";
import { bowlOpeningViewport, projectBowlPoint } from "./plating-canvas-geometry.js";

export interface PlatingCanvasProps {
  recipe: PrototypeRecipe;
  selectedSlotId: number | null;
  vesselMask: EllipseMask;
  vesselLabel: string;
  onDragStart: (slotId: number, point: Point2, viewport: ViewportRect) => boolean;
  onDragMove: (point: Point2) => DragPlacement;
  onDragEnd: () => PlatingDragRelease;
  onDragCancel: () => void;
  onSelectSlot: (slotId: number) => void;
  onDropIngredient?: (ingredientId: string, point: Point2, viewport: ViewportRect) => void;
}

type DragState = { slotId: number; pointerId: number };

const toppingColors: Readonly<Record<string, number>> = {
  "ingredient.scallion": 0x70a66d,
  "ingredient.onion": 0xd9a453,
  "ingredient.octopus": 0xd77c73,
};
const bowlAssetUrl = new URL("../../../assets/food/bowls/bwl001/bowl-oblique-v6.png", import.meta.url).href;

/** Pixi owns only the dish drawing and pointer surface; recipe edits return through callbacks. */
export function PlatingCanvas(props: PlatingCanvasProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const [dropActive, setDropActive] = useState(false);
  const appRef = useRef<Application | null>(null);
  const bowlTextureRef = useRef<Texture | null>(null);
  const dragRef = useRef<DragState | null>(null);
  const toppingsRef = useRef(new Map<number, Graphics>());
  const originRef = useRef(new Map<number, Point2>());
  const callbacksRef = useRef(props);
  const renderPropsRef = useRef(props);
  callbacksRef.current = props;
  renderPropsRef.current = props;
  const recipeId = props.recipe.id;
  const recipeRevision = props.recipe.slots;

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    let cancelled = false;
    let initialized = false;
    const app = new Application();

    const onMove = (event: FederatedPointerEvent) => {
      const drag = dragRef.current;
      const native = event.nativeEvent as PointerEvent;
      if (!drag || native.pointerId !== drag.pointerId) return;
      const point = { x: native.clientX, y: native.clientY };
      const placement = callbacksRef.current.onDragMove(point);
      const graphic = toppingsRef.current.get(drag.slotId);
      if (graphic) graphic.position.set(...projectCanvasPoint(placement, app.screen.width, app.screen.height));
    };

    const finishDrag = (event: FederatedPointerEvent) => {
      const native = event.nativeEvent as PointerEvent;
      const drag = dragRef.current;
      if (!drag || native.pointerId !== drag.pointerId) return;
      dragRef.current = null;
      const result = callbacksRef.current.onDragEnd();
      if (!result.accepted) {
        const origin = originRef.current.get(drag.slotId);
        const graphic = toppingsRef.current.get(drag.slotId);
        if (origin && graphic) graphic.position.set(...projectCanvasPoint(origin, app.screen.width, app.screen.height));
      }
      callbacksRef.current.onSelectSlot(drag.slotId);
      try { app.canvas.releasePointerCapture(native.pointerId); } catch { /* capture may already be released */ }
    };

    const cancelDrag = (event: FederatedPointerEvent) => {
      const native = event.nativeEvent as PointerEvent;
      const drag = dragRef.current;
      if (!drag || native.pointerId !== drag.pointerId) return;
      dragRef.current = null;
      callbacksRef.current.onDragCancel();
      const origin = originRef.current.get(drag.slotId);
      const graphic = toppingsRef.current.get(drag.slotId);
      if (origin && graphic) graphic.position.set(...projectCanvasPoint(origin, app.screen.width, app.screen.height));
    };

    void app.init({
      backgroundAlpha: 0,
      antialias: true,
      autoDensity: true,
      resolution: Math.min(window.devicePixelRatio || 1, 2),
      resizeTo: host,
    }).then(async () => {
      if (cancelled) {
        app.destroy({ removeView: true }, { children: true });
        return;
      }
      initialized = true;
      app.stage.eventMode = "static";
      app.stage.hitArea = app.screen;
      app.stage.on("globalpointermove", onMove);
      app.stage.on("pointerup", finishDrag);
      app.stage.on("pointerupoutside", finishDrag);
      app.stage.on("pointercancel", cancelDrag);
      host.appendChild(app.canvas);
      appRef.current = app;
      const bowlTexture = await Assets.load<Texture>(bowlAssetUrl);
      if (cancelled) return;
      bowlTextureRef.current = bowlTexture;
      host.dataset.bowlLoaded = "true";
      host.dataset.ready = "true";
      drawDish(app, renderPropsRef.current, bowlTexture, toppingsRef, originRef, dragRef);

      // resizeTo updates the renderer's screen, not the dimensions baked into Graphics.
      // Observe the host (including layout-only changes) and redraw in the new coordinate
      // space using the newest recipe/selection props.
      let resizeFrame = 0;
      let previousSize = { width: host.clientWidth, height: host.clientHeight };
      const cancelActiveDrag = () => {
        const drag = dragRef.current;
        if (!drag) return;
        dragRef.current = null;
        callbacksRef.current.onDragCancel();
        const origin = originRef.current.get(drag.slotId);
        const graphic = toppingsRef.current.get(drag.slotId);
        if (origin && graphic) graphic.position.set(...projectCanvasPoint(origin, app.screen.width, app.screen.height));
        try { app.canvas.releasePointerCapture(drag.pointerId); } catch { /* capture may already be released */ }
      };
      const scheduleRedraw = () => {
        if (resizeFrame) cancelAnimationFrame(resizeFrame);
        resizeFrame = requestAnimationFrame(() => {
          resizeFrame = 0;
          if (!cancelled && appRef.current === app) {
            drawDish(app, renderPropsRef.current, bowlTexture, toppingsRef, originRef, dragRef);
          }
        });
      };
      const resizeObserver = new ResizeObserver(() => {
        const nextSize = { width: host.clientWidth, height: host.clientHeight };
        if (nextSize.width === previousSize.width && nextSize.height === previousSize.height) return;
        previousSize = nextSize;
        cancelActiveDrag();
        scheduleRedraw();
      });
      resizeObserver.observe(host);
      app.renderer.on("resize", cancelActiveDrag);
      app.renderer.on("resize", scheduleRedraw);

      cleanupResize = () => {
        resizeObserver.disconnect();
        app.renderer.off("resize", cancelActiveDrag);
        app.renderer.off("resize", scheduleRedraw);
        if (resizeFrame) cancelAnimationFrame(resizeFrame);
      };
    }).catch((error: unknown) => {
      if (!cancelled) host.dataset.error = error instanceof Error ? error.message : "renderer_init_failed";
    });

    let cleanupResize = () => {};
    return () => {
      cancelled = true;
      cleanupResize();
      dragRef.current = null;
      app.stage.off("globalpointermove", onMove);
      app.stage.off("pointerup", finishDrag);
      app.stage.off("pointerupoutside", finishDrag);
      app.stage.off("pointercancel", cancelDrag);
      if (appRef.current === app) appRef.current = null;
      if (initialized) app.destroy({ removeView: true }, { children: true });
    };
  }, []);

  useEffect(() => {
    const app = appRef.current;
    if (app?.renderer && bowlTextureRef.current) drawDish(app, renderPropsRef.current, bowlTextureRef.current, toppingsRef, originRef, dragRef);
    // Recipe identity and slot content are the authoritative render inputs.
  }, [recipeId, recipeRevision, props.selectedSlotId]);

  const onDragOver = (event: DragEvent<HTMLDivElement>) => {
    if (!event.dataTransfer.types.includes("application/x-ramen-ingredient")) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = "copy";
    setDropActive(true);
  };
  const onDrop = (event: DragEvent<HTMLDivElement>) => {
    if (!event.dataTransfer.types.includes("application/x-ramen-ingredient")) return;
    event.preventDefault();
    setDropActive(false);
    const ingredientId = event.dataTransfer.getData("application/x-ramen-ingredient");
    const host = hostRef.current;
    if (!ingredientId || !host) return;
    const rect = host.getBoundingClientRect();
    callbacksRef.current.onDropIngredient?.(ingredientId, { x: event.clientX, y: event.clientY }, { left: rect.left, top: rect.top, width: rect.width, height: rect.height });
  };

  return <div className={`dish-canvas ${dropActive ? "is-drop-target" : ""}`} ref={hostRef} aria-label={props.vesselLabel} role="img"
    onDragOver={onDragOver} onDragLeave={() => setDropActive(false)} onDrop={onDrop} />;
}

function drawDish(
  app: Application,
  props: PlatingCanvasProps,
  bowlTexture: Texture,
  toppingsRef: { current: Map<number, Graphics> },
  originRef: { current: Map<number, Point2> },
  dragRef: { current: DragState | null },
): void {
  app.stage.removeChildren().forEach((child) => child.destroy({ children: true }));
  const width = app.screen.width;
  const height = app.screen.height;
  const size = Math.min(width, height);
  const cx = width / 2;
  const cy = height * 0.49;
  // The editor plate is mapped into the visible opening of this oblique three-quarter bowl.
  const rx = size * 0.51;
  const ry = size * 0.19;
  const foodY = cy;
  const foodRy = ry * 0.94;
  const toppingGraphics = new Map<number, Graphics>();
  const origins = new Map<number, Point2>();

  const bowl = new Container();
  const bowlArt = new Sprite(bowlTexture);
  bowlArt.anchor.set(0.5);
  bowlArt.width = size * 1.1;
  bowlArt.height = size * 0.74;
  bowlArt.position.set(cx, height * 0.56);
  bowl.addChild(bowlArt);
  app.stage.addChild(bowl);

  const soup = new Container();
  soup.addChild(new Graphics()
    .ellipse(cx, foodY, rx * 0.78, foodRy)
    .fill({ color: 0xf2d49b })
    .stroke({ color: 0xe4bc79, width: Math.max(2, size * 0.008) }));
  app.stage.addChild(soup);

  const noodles = new Container();
  const noodleLines = new Graphics();
  const noodleColor = 0xb98545;
  for (let line = 0; line < 7; line += 1) {
    const y = foodY - foodRy * 0.62 + line * foodRy * 0.18;
    noodleLines.moveTo(cx - size * 0.19, y);
    for (let segment = 1; segment <= 8; segment += 1) {
      const x = cx - size * 0.19 + segment * size * 0.0475;
      noodleLines.lineTo(x, y + Math.sin(segment * 1.5 + line) * size * 0.012);
    }
  }
  noodleLines.stroke({ color: noodleColor, width: Math.max(2, size * 0.008), cap: "round" });
  noodles.addChild(noodleLines);
  app.stage.addChild(noodles);

  const toppingLayer = new Container();
  const occupied = props.recipe.slots.filter((slot): slot is RecipeSlot => slot !== null)
    .sort((a, b) => a.placement.y - b.placement.y || a.slotId - b.slotId);
  for (const slot of occupied) {
    const assetColor = toppingColors[slot.ingredientId] ?? 0x9a8063;
    const cooked = slot.variantState === "roasted";
    const slotSize = size * 0.045 * slot.placement.scale;
    const topping = new Graphics()
      .ellipse(0, 0, slotSize * 1.28, slotSize * 0.78)
      .fill({ color: cooked ? 0x8d5830 : assetColor })
      .stroke({ color: slot.placement.locked ? 0x427d85 : 0xf8ecd7, width: Math.max(2, size * 0.006) });
    topping.position.set(...projectCanvasPoint(slot.placement, width, height));
    topping.rotation = slot.placement.rotationDeg * Math.PI / 180;
    topping.eventMode = "static";
    topping.cursor = slot.placement.locked ? "pointer" : "grab";
    topping.on("pointerdown", (event: FederatedPointerEvent) => {
      if (dragRef.current) return;
      const native = event.nativeEvent as PointerEvent;
      const rect = app.canvas.getBoundingClientRect();
      const point = { x: native.clientX, y: native.clientY };
      if (!props.onDragStart(slot.slotId, point, bowlOpeningViewport({ left: rect.left, top: rect.top, width: rect.width, height: rect.height }))) return;
      dragRef.current = { slotId: slot.slotId, pointerId: native.pointerId };
      try { app.canvas.setPointerCapture(native.pointerId); } catch { /* stage events still handle pointer movement */ }
    });
    toppingLayer.addChild(topping);
    toppingGraphics.set(slot.slotId, topping);
    origins.set(slot.slotId, { x: slot.placement.x, y: slot.placement.y });
  }
  app.stage.addChild(toppingLayer);

  if (props.selectedSlotId !== null) {
    const selected = occupied.find((slot) => slot.slotId === props.selectedSlotId);
    if (selected) {
      const ring = new Graphics()
        .ellipse(0, 0, size * 0.06 * selected.placement.scale, size * 0.052 * selected.placement.scale)
        .stroke({ color: 0xf8f1df, width: Math.max(2, size * 0.007) });
      ring.position.set(...projectCanvasPoint(selected.placement, width, height));
      app.stage.addChild(ring);
    }
  }

  // Give global pointer handlers the current render maps/callbacks after a recipe change.
  toppingsRef.current = toppingGraphics;
  originRef.current = origins;
}

/** Projects normalized recipe coordinates into the bowl's visible elliptical opening. */
function projectCanvasPoint(point: Point2, width: number, height: number): [number, number] {
  return projectBowlPoint(point, width, height);
}
