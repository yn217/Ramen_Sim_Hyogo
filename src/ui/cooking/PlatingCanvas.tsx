import { useEffect, useRef, useState, type DragEvent } from "react";
import { Application, Assets, Container, Ellipse, Graphics, Sprite, type FederatedPointerEvent, type Texture, type Ticker } from "pixi.js";
import type { PrototypeRecipe, RecipeSlot } from "../../systems/cooking/prototype/index.js";
import type { DragPlacement } from "../../systems/plating/interaction/pointer-drag.js";
import type { PlatingDragRelease } from "../../core/application/prototype-plating-drag.js";
import type { EllipseMask, Point2 } from "../../systems/plating/geometry/ellipse-mask.js";
import type { OccupiedBitmapMask } from "../../systems/plating/geometry/alpha-occupancy-mask.js";
import type { ViewportRect } from "../../systems/plating/geometry/coordinate-transform.js";
import { bowlOpeningViewport, projectBowlPoint } from "./plating-canvas-geometry.js";
import { prototypeArrangementFootprints, prototypeFootprintCatalog } from "./prototype-data.js";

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
type DragLiftVisual = {
  container: Container;
  art: Container;
  shadow: Graphics;
  footprintHeight: number;
  baseZIndex: number;
  tickerCallback: ((ticker: Ticker) => void) | null;
};

const toppingAssetUrls: Readonly<Record<string, string>> = {
  "ingredient.scallion": new URL("../../../assets/food/toppings/top008-oblique-v5.png", import.meta.url).href,
  "ingredient.onion": new URL("../../../assets/food/toppings/top001-oblique-v5.png", import.meta.url).href,
  "ingredient.onion:roasted": new URL("../../../assets/food/toppings/top002-oblique-v5.png", import.meta.url).href,
  "ingredient.octopus": new URL("../../../assets/food/toppings/top005-oblique-v5.png", import.meta.url).href,
};
const brothAssetUrl = new URL("../../../assets/food/broths/bro001-oblique-v5.png", import.meta.url).href;
const noodleAssetUrl = new URL("../../../assets/food/noodles/ndl001-oblique-v5.png", import.meta.url).href;
const bowlAssetUrl = new URL("../../../assets/food/bowls/bwl001/bowl-oblique-v6.png", import.meta.url).href;
const baseDishAssetUrls = [bowlAssetUrl, brothAssetUrl, noodleAssetUrl];

/** Pixi owns only the dish drawing and pointer surface; recipe edits return through callbacks. */
export function PlatingCanvas(props: PlatingCanvasProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const [dropActive, setDropActive] = useState(false);
  const appRef = useRef<Application | null>(null);
  const dishTexturesRef = useRef<ReadonlyMap<string, Texture> | null>(null);
  const dragRef = useRef<DragState | null>(null);
  const dragLiftVisualsRef = useRef(new Map<number, DragLiftVisual>());
  const toppingsRef = useRef(new Map<number, Container>());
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
      const topping = toppingsRef.current.get(drag.slotId);
      if (topping) topping.position.set(...projectCanvasPoint(placement, app.screen.width, app.screen.height));
    };

    const finishDrag = (event: FederatedPointerEvent) => {
      const native = event.nativeEvent as PointerEvent;
      const drag = dragRef.current;
      if (!drag || native.pointerId !== drag.pointerId) return;
      dragRef.current = null;
      const result = callbacksRef.current.onDragEnd();
      if (!result.accepted) {
        const origin = originRef.current.get(drag.slotId);
        const topping = toppingsRef.current.get(drag.slotId);
        if (origin && topping) topping.position.set(...projectCanvasPoint(origin, app.screen.width, app.screen.height));
      }
      stopDragLift(app, dragLiftVisualsRef.current.get(drag.slotId));
      app.canvas.dataset.dragLiftActive = "false";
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
      const topping = toppingsRef.current.get(drag.slotId);
      if (origin && topping) topping.position.set(...projectCanvasPoint(origin, app.screen.width, app.screen.height));
      stopDragLift(app, dragLiftVisualsRef.current.get(drag.slotId));
      app.canvas.dataset.dragLiftActive = "false";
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
      const textureByUrl = await loadDishTextures(renderPropsRef.current.recipe);
      if (cancelled) return;
      dishTexturesRef.current = textureByUrl;
      host.dataset.bowlLoaded = "true";
      host.dataset.ready = "true";
      host.dataset.toppingsLoaded = "true";
      host.dataset.dishAssetsLoaded = "true";
      app.canvas.dataset.dragLiftActive = "false";
      drawDish(app, renderPropsRef.current, textureByUrl, toppingsRef, originRef, dragRef, dragLiftVisualsRef);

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
        const topping = toppingsRef.current.get(drag.slotId);
        if (origin && topping) topping.position.set(...projectCanvasPoint(origin, app.screen.width, app.screen.height));
        stopDragLift(app, dragLiftVisualsRef.current.get(drag.slotId));
        app.canvas.dataset.dragLiftActive = "false";
        try { app.canvas.releasePointerCapture(drag.pointerId); } catch { /* capture may already be released */ }
      };
      const scheduleRedraw = () => {
        if (resizeFrame) cancelAnimationFrame(resizeFrame);
        resizeFrame = requestAnimationFrame(() => {
          resizeFrame = 0;
          if (!cancelled && appRef.current === app) {
            const latestTextures = dishTexturesRef.current;
            if (latestTextures) drawDish(app, renderPropsRef.current, latestTextures, toppingsRef, originRef, dragRef, dragLiftVisualsRef);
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
      clearDragLiftVisuals(app, dragLiftVisualsRef.current);
      if (appRef.current === app) appRef.current = null;
      if (initialized) app.destroy({ removeView: true }, { children: true });
    };
  }, []);

  useEffect(() => {
    const app = appRef.current;
    if (!app?.renderer) return;
    let cancelled = false;
    void loadDishTextures(renderPropsRef.current.recipe).then((textures) => {
      if (cancelled || appRef.current !== app) return;
      dishTexturesRef.current = textures;
      hostRef.current?.setAttribute("data-toppings-loaded", "true");
      drawDish(app, renderPropsRef.current, textures, toppingsRef, originRef, dragRef, dragLiftVisualsRef);
    }).catch(() => {
      if (!cancelled && hostRef.current) hostRef.current.dataset.textureError = "ingredient_asset_load_failed";
    });
    return () => { cancelled = true; };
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
  dishTextures: ReadonlyMap<string, Texture>,
  toppingsRef: { current: Map<number, Container> },
  originRef: { current: Map<number, Point2> },
  dragRef: { current: DragState | null },
  dragLiftVisualsRef: { current: Map<number, DragLiftVisual> },
): void {
  clearDragLiftVisuals(app, dragLiftVisualsRef.current);
  app.stage.removeChildren().forEach((child) => child.destroy({ children: true }));
  const width = app.screen.width;
  const height = app.screen.height;
  const size = Math.min(width, height);
  const cx = width / 2;
  const cy = height * 0.49;
  // The editor plate is mapped into the visible opening of this oblique three-quarter bowl.
  const foodY = cy;
  const brothTexture = dishTextures.get(brothAssetUrl);
  const noodleTexture = dishTextures.get(noodleAssetUrl);
  const toppingGraphics = new Map<number, Container>();
  const origins = new Map<number, Point2>();

  const bowl = new Container();
  const bowlArt = new Sprite(dishTextures.get(bowlAssetUrl)!);
  bowlArt.anchor.set(0.5);
  bowlArt.width = size * 1.1;
  bowlArt.height = size * 0.74;
  bowlArt.position.set(cx, height * 0.56);
  bowl.addChild(bowlArt);
  app.stage.addChild(bowl);

  if (brothTexture) {
    const broth = new Sprite(brothTexture);
    broth.anchor.set(0.5);
    broth.width = size * 0.84;
    broth.height = size * 0.35;
    broth.position.set(cx, foodY);
    app.stage.addChild(broth);
  }
  if (noodleTexture) {
    const noodles = new Sprite(noodleTexture);
    noodles.anchor.set(0.5);
    noodles.width = size * 0.43;
    noodles.height = size * 0.31;
    noodles.position.set(cx, foodY);
    app.stage.addChild(noodles);
  }

  const toppingLayer = new Container();
  toppingLayer.sortableChildren = true;
  const occupied = props.recipe.slots.filter((slot): slot is RecipeSlot => slot !== null)
    .sort((a, b) => a.placement.y - b.placement.y || a.slotId - b.slotId);
  for (const [depthIndex, slot] of occupied.entries()) {
    const footprintKey = `${slot.ingredientId}:${slot.variantState}`;
    const footprint = prototypeArrangementFootprints[footprintKey] ?? prototypeArrangementFootprints[slot.ingredientId];
    const alphaMask = prototypeFootprintCatalog.footprints[footprintKey]?.mask
      ?? prototypeFootprintCatalog.footprints[slot.ingredientId]?.mask;
    const footprintWidth = footprint?.width ?? prototypeFootprintCatalog.prototypeRenderBounds.width;
    const footprintHeight = footprint?.height ?? prototypeFootprintCatalog.prototypeRenderBounds.height;
    const assetUrl = toppingAssetUrls[footprintKey] ?? toppingAssetUrls[slot.ingredientId];
    const texture = assetUrl ? dishTextures.get(assetUrl) : undefined;
    const topping = new Container();
    topping.zIndex = depthIndex;
    const hitArea = alphaMask
      ? createAlphaHitArea(alphaMask, footprintWidth, footprintHeight)
      : new Ellipse(0, 0, footprintWidth * 0.34, footprintHeight * 0.34);
    topping.hitArea = hitArea;
    const shadow = new Graphics()
      .ellipse(0, 0, footprintWidth * 0.34, footprintHeight * 0.12)
      .fill({ color: 0x241a14 });
    shadow.position.y = footprintHeight * 0.14;
    shadow.alpha = 0;
    const art = new Container();
    if (texture) {
      const sprite = new Sprite(texture);
      sprite.anchor.set(0.5);
      sprite.width = footprintWidth;
      sprite.height = footprintHeight;
      // The parent container owns pointer hit testing, so transparent sprite bounds aren't clickable.
      art.addChild(sprite);
    } else {
      art.addChild(new Graphics().ellipse(0, 0, footprintWidth * 0.28, footprintHeight * 0.28).fill({ color: 0x9a8063 }));
    }
    if (slot.placement.locked) {
      art.addChild(new Graphics().ellipse(0, 0, footprintWidth * 0.42, footprintHeight * 0.42)
        .stroke({ color: 0x427d85, width: 0.014 }));
    }
    topping.addChild(shadow, art);
    topping.position.set(...projectCanvasPoint(slot.placement, width, height));
    topping.rotation = slot.placement.rotationDeg * Math.PI / 180;
    topping.scale.set(width * 0.8 * slot.placement.scale, height * 0.24 * slot.placement.scale);
    topping.eventMode = "static";
    topping.cursor = slot.placement.locked ? "pointer" : "grab";
    topping.on("pointerdown", (event: FederatedPointerEvent) => {
      if (dragRef.current) return;
      const native = event.nativeEvent as PointerEvent;
      const rect = app.canvas.getBoundingClientRect();
      const point = { x: native.clientX, y: native.clientY };
      if (!props.onDragStart(slot.slotId, point, bowlOpeningViewport({ left: rect.left, top: rect.top, width: rect.width, height: rect.height }))) return;
      dragRef.current = { slotId: slot.slotId, pointerId: native.pointerId };
      const liftVisual = dragLiftVisualsRef.current.get(slot.slotId);
      if (liftVisual) {
        topping.zIndex = Number.MAX_SAFE_INTEGER;
        toppingLayer.sortChildren();
        startDragLift(app, liftVisual);
        app.canvas.dataset.dragLiftActive = "true";
      }
      try { app.canvas.setPointerCapture(native.pointerId); } catch { /* stage events still handle pointer movement */ }
    });
    toppingLayer.addChild(topping);
    dragLiftVisualsRef.current.set(slot.slotId, {
      container: topping,
      art,
      shadow,
      footprintHeight,
      baseZIndex: depthIndex,
      tickerCallback: null,
    });
    toppingGraphics.set(slot.slotId, topping);
    origins.set(slot.slotId, { x: slot.placement.x, y: slot.placement.y });
  }
  app.stage.addChild(toppingLayer);

  if (props.selectedSlotId !== null) {
    const selected = occupied.find((slot) => slot.slotId === props.selectedSlotId);
    if (selected) {
      const selectedFootprint = prototypeArrangementFootprints[`${selected.ingredientId}:${selected.variantState}`]
        ?? prototypeArrangementFootprints[selected.ingredientId];
      const footprintWidth = selectedFootprint?.width ?? prototypeFootprintCatalog.prototypeRenderBounds.width;
      const footprintHeight = selectedFootprint?.height ?? prototypeFootprintCatalog.prototypeRenderBounds.height;
      const ring = new Graphics()
        .ellipse(0, 0, width * 0.8 * footprintWidth * 0.56 * selected.placement.scale, height * 0.24 * footprintHeight * 0.56 * selected.placement.scale)
        .stroke({ color: 0xf8f1df, width: Math.max(2, size * 0.007) });
      ring.position.set(...projectCanvasPoint(selected.placement, width, height));
      app.stage.addChild(ring);
    }
  }

  // Give global pointer handlers the current render maps/callbacks after a recipe change.
  toppingsRef.current = toppingGraphics;
  originRef.current = origins;
}

async function loadDishTextures(recipe: PrototypeRecipe): Promise<ReadonlyMap<string, Texture>> {
  const urls = new Set(baseDishAssetUrls);
  for (const slot of recipe.slots) {
    if (!slot) continue;
    const url = toppingAssetUrls[slot.variantState === "roasted" ? `${slot.ingredientId}:roasted` : slot.ingredientId];
    if (url) urls.add(url);
  }
  const textures = new Map<string, Texture>();
  await Promise.all([...urls].map(async (url) => textures.set(url, await Assets.load<Texture>(url))));
  return textures;
}

/** Projects normalized recipe coordinates into the bowl's visible elliptical opening. */
function projectCanvasPoint(point: Point2, width: number, height: number): [number, number] {
  return projectBowlPoint(point, width, height);
}

export function createAlphaHitArea(mask: OccupiedBitmapMask, boundsWidth: number, boundsHeight: number) {
  return {
    contains(x: number, y: number): boolean {
      const column = Math.floor((x / boundsWidth + 0.5) * mask.width);
      const row = Math.floor((y / boundsHeight + 0.5) * mask.height);
      return row >= 0 && row < mask.height && column >= 0 && column < mask.width && mask.rows[row]?.[column] === "1";
    },
  };
}

export function sampleDragLift(progress: number, footprintHeight: number): { y: number; scale: number; shadowAlpha: number } {
  const t = Math.max(0, Math.min(1, progress));
  const eased = t * (2 - t);
  return { y: eased === 0 ? 0 : -footprintHeight * 0.2 * eased, scale: 1 + 0.06 * eased, shadowAlpha: 0.22 * eased };
}

function startDragLift(app: Application, visual: DragLiftVisual): void {
  stopDragLift(app, visual);
  const apply = (progress: number) => {
    const values = sampleDragLift(progress, visual.footprintHeight);
    visual.art.y = values.y;
    visual.art.scale.set(values.scale);
    visual.shadow.alpha = values.shadowAlpha;
  };
  const reducedMotion = typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reducedMotion) {
    apply(1);
    return;
  }
  let elapsedMs = 0;
  const animate = (ticker: Ticker) => {
    elapsedMs += Math.min(ticker.deltaMS, 34);
    const progress = Math.min(1, elapsedMs / 120);
    apply(progress);
    if (progress >= 1) {
      app.ticker.remove(animate);
      visual.tickerCallback = null;
    }
  };
  visual.tickerCallback = animate;
  app.ticker.add(animate);
}

function stopDragLift(app: Application, visual: DragLiftVisual | undefined): void {
  if (!visual) return;
  if (visual.tickerCallback) app.ticker.remove(visual.tickerCallback);
  visual.tickerCallback = null;
  visual.art.position.set(0, 0);
  visual.art.scale.set(1);
  visual.shadow.alpha = 0;
  visual.container.zIndex = visual.baseZIndex;
  visual.container.parent?.sortChildren();
}

function clearDragLiftVisuals(app: Application, visuals: Map<number, DragLiftVisual>): void {
  for (const visual of visuals.values()) stopDragLift(app, visual);
  visuals.clear();
}
