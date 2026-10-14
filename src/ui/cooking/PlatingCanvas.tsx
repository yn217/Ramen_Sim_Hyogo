import { useEffect, useRef, useState, type DragEvent } from "react";
import { Application, Assets, Container, Ellipse, Graphics, Sprite, type FederatedPointerEvent, type Texture, type Ticker } from "pixi.js";
import type { PrototypeRecipe, RecipeSlot } from "../../systems/cooking/prototype/index.js";
import type { DragPlacement } from "../../systems/plating/interaction/pointer-drag.js";
import type { PlatingDragRelease } from "../../core/application/prototype-plating-drag.js";
import type { EllipseMask, Point2 } from "../../systems/plating/geometry/ellipse-mask.js";
import type { OccupiedBitmapMask } from "../../systems/plating/geometry/alpha-occupancy-mask.js";
import type { ViewportRect } from "../../systems/plating/geometry/coordinate-transform.js";
import { createFootprintContainmentTester, type PlatingFootprint } from "../../systems/plating/geometry/arrangement-geometry.js";
import { bowlOpeningSize, bowlOpeningViewport, fitAlphaContentToRect, fitObliqueDish, projectBowlPoint } from "./plating-canvas-geometry.js";
import { resolveBrothAsset, resolveNoodleAsset, resolveToppingAsset } from "./plating-asset-resolver.js";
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

type DragState = {
  slotId: number;
  pointerId: number;
  lastPlacement: DragPlacement;
  containsPlacement: (placement: RecipeSlot["placement"]) => boolean;
  invalidMarker: Graphics;
};
type DragLiftVisual = {
  container: Container;
  art: Container;
  shadow: Graphics;
  footprintHeight: number;
  baseZIndex: number;
  placement: DragPlacement;
  hitArea: { contains(x: number, y: number): boolean };
  containsPlacement: (placement: RecipeSlot["placement"]) => boolean;
  invalidMarker: Graphics;
  tickerCallback: ((ticker: Ticker) => void) | null;
};

const bowlAssetUrl = new URL("../../../assets/food/bowls/bwl001/bowl-oblique-v6.png", import.meta.url).href;
const bowlFrontAssetUrl = new URL("../../../assets/food/bowls/bwl001/bwl001-foreground-oblique-v2.png", import.meta.url).href;

/** Pixi owns only the dish drawing and pointer surface; recipe edits return through callbacks. */
export function PlatingCanvas(props: PlatingCanvasProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const [dropActive, setDropActive] = useState(false);
  const appRef = useRef<Application | null>(null);
  const dishTexturesRef = useRef<ReadonlyMap<string, Texture> | null>(null);
  const textureLoadRevisionRef = useRef(0);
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
  const brothVisualAssetId = props.recipe.broth.visualAssetId;
  const noodleVisualAssetId = props.recipe.noodles.visualAssetId;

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
      drag.lastPlacement = placement;
      const topping = toppingsRef.current.get(drag.slotId);
      if (topping) topping.position.set(...projectCanvasPoint(placement, app.screen.width, app.screen.height));
      drag.invalidMarker.visible = !drag.containsPlacement(placement);
    };

    const finishDrag = (event: FederatedPointerEvent) => {
      const native = event.nativeEvent as PointerEvent;
      const drag = dragRef.current;
      if (!drag || native.pointerId !== drag.pointerId) return;
      dragRef.current = null;
      // Pointer-up can arrive without a final move event; use its coordinates as the last preview.
      drag.lastPlacement = callbacksRef.current.onDragMove({ x: native.clientX, y: native.clientY });
      const withinVessel = drag.containsPlacement(drag.lastPlacement);
      drag.invalidMarker.visible = !withinVessel;
      const result = withinVessel ? callbacksRef.current.onDragEnd() : null;
      if (!result?.accepted) {
        if (!withinVessel) callbacksRef.current.onDragCancel();
        const origin = originRef.current.get(drag.slotId);
        const topping = toppingsRef.current.get(drag.slotId);
        if (origin && topping) topping.position.set(...projectCanvasPoint(origin, app.screen.width, app.screen.height));
      }
      stopDragLift(app, dragLiftVisualsRef.current.get(drag.slotId));
      app.canvas.dataset.dragLiftActive = "false";
      drag.invalidMarker.visible = false;
      callbacksRef.current.onSelectSlot(drag.slotId);
      try { app.canvas.releasePointerCapture(native.pointerId); } catch { /* capture may already be released */ }
    };

    const cancelActiveDrag = (pointerId?: number, releaseCapture = false) => {
      const drag = dragRef.current;
      if (!drag || (pointerId !== undefined && pointerId !== drag.pointerId)) return;
      dragRef.current = null;
      callbacksRef.current.onDragCancel();
      drag.invalidMarker.visible = false;
      const origin = originRef.current.get(drag.slotId);
      const topping = toppingsRef.current.get(drag.slotId);
      if (origin && topping) topping.position.set(...projectCanvasPoint(origin, app.screen.width, app.screen.height));
      stopDragLift(app, dragLiftVisualsRef.current.get(drag.slotId));
      if (initialized) app.canvas.dataset.dragLiftActive = "false";
      if (releaseCapture) {
        try { app.canvas.releasePointerCapture(drag.pointerId); } catch { /* capture may already be released */ }
      }
    };

    const cancelDrag = (event: FederatedPointerEvent) => {
      const native = event.nativeEvent as PointerEvent;
      cancelActiveDrag(native.pointerId);
    };

    const onLostPointerCapture = (event: PointerEvent) => {
      cancelActiveDrag(event.pointerId);
    };

    const onWindowBlur = () => {
      cancelActiveDrag(undefined, true);
    };

    const onCanvasPointerDown = (native: PointerEvent) => {
      if (dragRef.current) return;
      const rect = app.canvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const canvasPoint = {
        x: (native.clientX - rect.left) * app.screen.width / rect.width,
        y: (native.clientY - rect.top) * app.screen.height / rect.height,
      };
      const candidates = [...toppingsRef.current.entries()].sort(([leftId], [rightId]) =>
        (dragLiftVisualsRef.current.get(rightId)?.baseZIndex ?? 0) - (dragLiftVisualsRef.current.get(leftId)?.baseZIndex ?? 0));
      const hit = candidates.find(([slotId, topping]) => {
        const visual = dragLiftVisualsRef.current.get(slotId);
        if (!visual) return false;
        const local = topping.toLocal(canvasPoint);
        return visual.hitArea.contains(local.x, local.y);
      });
      if (!hit) return;
      const [slotId] = hit;
      const visual = dragLiftVisualsRef.current.get(slotId);
      if (!visual) return;
      const point = { x: native.clientX, y: native.clientY };
      const viewport = bowlOpeningViewport({ left: rect.left, top: rect.top, width: rect.width, height: rect.height });
      if (!callbacksRef.current.onDragStart(slotId, point, viewport)) {
        callbacksRef.current.onSelectSlot(slotId);
        return;
      }
      dragRef.current = {
        slotId,
        pointerId: native.pointerId,
        lastPlacement: { ...visual.placement },
        containsPlacement: visual.containsPlacement,
        invalidMarker: visual.invalidMarker,
      };
      visual.container.zIndex = Number.MAX_SAFE_INTEGER;
      visual.container.parent?.sortChildren();
      startDragLift(app, visual);
      app.canvas.dataset.dragLiftActive = "true";
      try { app.canvas.setPointerCapture(native.pointerId); } catch { /* stage events still handle pointer movement */ }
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
      app.canvas.addEventListener("pointerdown", onCanvasPointerDown);
      app.canvas.addEventListener("lostpointercapture", onLostPointerCapture);
      window.addEventListener("blur", onWindowBlur);
      appRef.current = app;
      host.dataset.toppingsLoaded = "false";
      const textureLoadRevision = ++textureLoadRevisionRef.current;
      const textureByUrl = await loadDishTextures(renderPropsRef.current.recipe);
      if (cancelled) return;
      if (textureLoadRevision !== textureLoadRevisionRef.current) {
        recordDiscardedTextureLoad(host);
        return;
      }
      dishTexturesRef.current = textureByUrl;
      updateTextureStatus(host, renderPropsRef.current.recipe, textureByUrl);
      const hasBowlTexture = textureByUrl.has(bowlAssetUrl);
      host.dataset.bowlLoaded = String(hasBowlTexture);
      host.dataset.bowlFallback = String(!hasBowlTexture);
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
        cancelActiveDrag(undefined, true);
        scheduleRedraw();
      });
      resizeObserver.observe(host);
      const cancelDragOnResize = () => cancelActiveDrag(undefined, true);
      app.renderer.on("resize", cancelDragOnResize);
      app.renderer.on("resize", scheduleRedraw);

      cleanupResize = () => {
        resizeObserver.disconnect();
        app.renderer.off("resize", cancelDragOnResize);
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
      // Unmounting the Pixi surface must release the domain pointer gesture too.
      // Otherwise PrototypePlatingDrag can remain locked after its visual is gone.
      const activeDrag = dragRef.current;
      if (activeDrag) {
        callbacksRef.current.onDragCancel();
        activeDrag.invalidMarker.visible = false;
      }
      dragRef.current = null;
      app.stage.off("globalpointermove", onMove);
      app.stage.off("pointerup", finishDrag);
      app.stage.off("pointerupoutside", finishDrag);
      app.stage.off("pointercancel", cancelDrag);
      app.canvas.removeEventListener("pointerdown", onCanvasPointerDown);
      app.canvas.removeEventListener("lostpointercapture", onLostPointerCapture);
      window.removeEventListener("blur", onWindowBlur);
      clearDragLiftVisuals(app, dragLiftVisualsRef.current);
      if (appRef.current === app) appRef.current = null;
      if (initialized) app.destroy({ removeView: true }, { children: true });
    };
  }, []);

  useEffect(() => {
    const app = appRef.current;
    if (!app?.renderer) return;
    let cancelled = false;
    const host = hostRef.current;
    if (host) host.dataset.toppingsLoaded = "false";
    const textureLoadRevision = ++textureLoadRevisionRef.current;
    void loadDishTextures(renderPropsRef.current.recipe).then((textures) => {
      if (cancelled || appRef.current !== app) return;
      if (textureLoadRevision !== textureLoadRevisionRef.current) {
        if (host) recordDiscardedTextureLoad(host);
        return;
      }
      dishTexturesRef.current = textures;
      if (host) {
        updateTextureStatus(host, renderPropsRef.current.recipe, textures);
        host.setAttribute("data-toppings-loaded", "true");
      }
      drawDish(app, renderPropsRef.current, textures, toppingsRef, originRef, dragRef, dragLiftVisualsRef);
    }).catch(() => {
      if (!cancelled && hostRef.current) hostRef.current.dataset.textureError = "ingredient_asset_load_failed";
    });
    return () => { cancelled = true; };
    // Recipe identity and slot content are the authoritative render inputs.
  }, [recipeId, recipeRevision, brothVisualAssetId, noodleVisualAssetId, props.selectedSlotId]);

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
  // Rebuilding the scene removes the display objects that own an active drag.
  // Cancel its domain gesture first so a recipe/texture refresh cannot leave it locked.
  const activeDrag = dragRef.current;
  if (activeDrag) {
    dragRef.current = null;
    props.onDragCancel();
    activeDrag.invalidMarker.visible = false;
    const origin = originRef.current.get(activeDrag.slotId);
    const topping = toppingsRef.current.get(activeDrag.slotId);
    if (origin && topping) topping.position.set(...projectCanvasPoint(origin, app.screen.width, app.screen.height));
    stopDragLift(app, dragLiftVisualsRef.current.get(activeDrag.slotId));
    app.canvas.dataset.dragLiftActive = "false";
  }
  clearDragLiftVisuals(app, dragLiftVisualsRef.current);
  app.stage.removeChildren().forEach((child) => child.destroy({ children: true }));
  const width = app.screen.width;
  const height = app.screen.height;
  // Keep the oblique vessel at its authored ratio as the Pixi stage changes shape.
  const dishLayout = fitObliqueDish(width, height);
  const size = dishLayout.scale;
  const cx = dishLayout.centerX;
  const openingSize = bowlOpeningSize(width, height);
  // The editor plate is mapped into the visible opening of this oblique three-quarter bowl.
  const foodY = dishLayout.foodCenterY;
  const brothAsset = resolveBrothAsset(props.recipe.broth.visualAssetId);
  const noodleAssetUrl = resolveNoodleAsset(props.recipe.noodles.visualAssetId);
  const brothTexture = dishTextures.get(brothAsset.url);
  const noodleTexture = dishTextures.get(noodleAssetUrl);
  const toppingGraphics = new Map<number, Container>();
  const origins = new Map<number, Point2>();

  const bowlTexture = dishTextures.get(bowlAssetUrl);
  const bowlFrontTexture = dishTextures.get(bowlFrontAssetUrl);
  if (bowlTexture) {
    const bowl = new Sprite(bowlTexture);
    bowl.anchor.set(0.5);
    bowl.width = size * 1.1;
    bowl.height = size * 0.74;
    bowl.position.set(cx, dishLayout.bowlCenterY);
    app.stage.addChild(bowl);
  } else {
    drawFallbackBowlBack(app, cx, dishLayout.bowlCenterY, size);
  }

  if (brothTexture) {
    const broth = new Sprite(brothTexture);
    broth.anchor.set(0.5);
    const brothCenterY = foodY + size * 0.015;
    const fit = fitAlphaContentToRect({
      centerX: cx,
      centerY: brothCenterY,
      width: openingSize.width,
      height: openingSize.height,
    }, brothAsset.alphaBounds);
    broth.width = fit.width;
    broth.height = fit.height;
    broth.position.set(fit.centerX, fit.centerY);
    // Some catalog broth textures have square opaque bounds; clip every broth to
    // the same oblique liquid opening so alternate recipes cannot cover the rim.
    const brothMask = new Graphics()
      .ellipse(cx, brothCenterY, openingSize.width / 2, openingSize.height / 2)
      .fill({ color: 0xffffff });
    broth.mask = brothMask;
    app.stage.addChild(brothMask, broth);
  } else {
    drawFallbackBroth(app, cx, foodY + size * 0.015, openingSize.width, openingSize.height, props.recipe.broth.visualAssetId);
  }
  if (noodleTexture) {
    const noodles = new Sprite(noodleTexture);
    noodles.anchor.set(0.5);
    noodles.width = size * 0.56;
    noodles.height = size * 0.38;
    noodles.position.set(cx, foodY);
    app.stage.addChild(noodles);
  } else {
    drawFallbackNoodles(app, cx, foodY, size);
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
    const containmentFootprint: PlatingFootprint = footprint ?? {
      width: footprintWidth,
      height: footprintHeight,
      mask: { width: 1, height: 1, rows: ["1"] },
    };
    const containsPlacement = createFootprintContainmentTester(containmentFootprint, props.vesselMask);
    const assetUrl = resolveToppingAsset(slot);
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
      art.addChild(new Graphics().ellipse(0, 0, footprintWidth * 0.28, footprintHeight * 0.28).fill({ color: fallbackToppingColor(slot) }));
    }
    if (slot.placement.locked) {
      art.addChild(new Graphics().ellipse(0, 0, footprintWidth * 0.42, footprintHeight * 0.42)
        .stroke({ color: 0x427d85, width: 0.014 }));
    }
    topping.addChild(shadow, art);
    const invalidMarker = new Graphics()
      .ellipse(0, 0, footprintWidth * 0.58, footprintHeight * 0.58)
      .stroke({ color: 0xe34b38, width: 0.018 });
    invalidMarker.visible = false;
    topping.addChild(invalidMarker);
    topping.position.set(...projectCanvasPoint(slot.placement, width, height));
    topping.rotation = slot.placement.rotationDeg * Math.PI / 180;
    topping.scale.set(openingSize.width * slot.placement.scale, openingSize.height * slot.placement.scale);
    topping.eventMode = "static";
    // Hit-test the parent alpha footprint directly; decorative shadow/art children must not mask it.
    topping.interactiveChildren = false;
    topping.cursor = slot.placement.locked ? "pointer" : "grab";
    toppingLayer.addChild(topping);
    dragLiftVisualsRef.current.set(slot.slotId, {
      container: topping,
      art,
      shadow,
      footprintHeight,
      baseZIndex: depthIndex,
      placement: { ...slot.placement },
      hitArea,
      containsPlacement,
      invalidMarker,
      tickerCallback: null,
    });
    toppingGraphics.set(slot.slotId, topping);
    origins.set(slot.slotId, { x: slot.placement.x, y: slot.placement.y });
  }
  app.stage.addChild(toppingLayer);

  // A matching oblique foreground asset covers the near wall after all food layers.
  // The old same-texture mask remains a fallback until this candidate is reviewed.
  const bowlLeft = cx - size * 0.55;
  const bowlTop = dishLayout.bowlCenterY - size * 0.37;
  const bowlWidth = size * 1.1;
  const bowlHeight = size * 0.74;
  if (bowlFrontTexture) {
    const frontRim = new Sprite(bowlFrontTexture);
    frontRim.anchor.set(0.5);
    frontRim.width = bowlWidth;
    frontRim.height = bowlHeight;
    frontRim.position.set(cx, dishLayout.bowlCenterY);
    app.stage.addChild(frontRim);
  } else if (bowlTexture) {
    const frontMask = new Graphics();
    frontMask
      .moveTo(bowlLeft + bowlWidth * 0.025, bowlTop + bowlHeight * 0.57)
      .quadraticCurveTo(cx, bowlTop + bowlHeight * 0.95, bowlLeft + bowlWidth * 0.975, bowlTop + bowlHeight * 0.57)
      .lineTo(bowlLeft + bowlWidth, bowlTop + bowlHeight)
      .lineTo(bowlLeft, bowlTop + bowlHeight)
      .closePath()
      .fill({ color: 0xffffff });
    const frontRim = new Sprite(bowlTexture);
    frontRim.anchor.set(0.5);
    frontRim.width = bowlWidth;
    frontRim.height = bowlHeight;
    frontRim.position.set(cx, dishLayout.bowlCenterY);
    frontRim.mask = frontMask;
    app.stage.addChild(frontMask, frontRim);
  } else {
    drawFallbackBowlFront(app, bowlLeft, bowlTop, bowlWidth, bowlHeight, cx);
  }

  if (props.selectedSlotId !== null) {
    const selected = occupied.find((slot) => slot.slotId === props.selectedSlotId);
    if (selected) {
      const selectedFootprint = prototypeArrangementFootprints[`${selected.ingredientId}:${selected.variantState}`]
        ?? prototypeArrangementFootprints[selected.ingredientId];
      const footprintWidth = selectedFootprint?.width ?? prototypeFootprintCatalog.prototypeRenderBounds.width;
      const footprintHeight = selectedFootprint?.height ?? prototypeFootprintCatalog.prototypeRenderBounds.height;
      const ring = new Graphics()
        .ellipse(0, 0, openingSize.width * footprintWidth * 0.56 * selected.placement.scale, openingSize.height * footprintHeight * 0.56 * selected.placement.scale)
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
  const urls = dishAssetUrls(recipe);
  const textures = new Map<string, Texture>();
  await Promise.all([...urls].map(async (url) => {
    try {
      textures.set(url, await Assets.load<Texture>(url));
    } catch {
      // Missing art uses deterministic Pixi shapes so recipe editing remains available.
    }
  }));
  return textures;
}

function dishAssetUrls(recipe: PrototypeRecipe): Set<string> {
  const urls = new Set([bowlAssetUrl, bowlFrontAssetUrl, resolveBrothAsset(recipe.broth.visualAssetId).url, resolveNoodleAsset(recipe.noodles.visualAssetId)]);
  for (const slot of recipe.slots) {
    if (!slot) continue;
    const url = resolveToppingAsset(slot);
    if (url) urls.add(url);
  }
  return urls;
}

function updateTextureStatus(host: HTMLElement, recipe: PrototypeRecipe, textures: ReadonlyMap<string, Texture>): void {
  const missingCount = [...dishAssetUrls(recipe)].filter((url) => !textures.has(url)).length;
  if (missingCount) {
    host.dataset.textureError = "asset_load_failed";
    host.dataset.assetFallbackCount = String(missingCount);
  } else {
    delete host.dataset.textureError;
    delete host.dataset.assetFallbackCount;
  }
}

function recordDiscardedTextureLoad(host: HTMLElement): void {
  host.dataset.staleTextureLoadsDiscarded = String(Number(host.dataset.staleTextureLoadsDiscarded ?? 0) + 1);
}

function drawFallbackBowlBack(app: Application, centerX: number, centerY: number, size: number): void {
  const art = new Graphics()
    .ellipse(centerX, centerY, size * 0.55, size * 0.37).fill({ color: 0x23477d })
    .ellipse(centerX, centerY - size * 0.018, size * 0.515, size * 0.32).fill({ color: 0xf3ead4 })
    .ellipse(centerX, centerY - size * 0.055, size * 0.455, size * 0.255)
    .stroke({ color: 0x173b70, width: Math.max(2, size * 0.012) });
  app.stage.addChild(art);
}

function drawFallbackBroth(app: Application, centerX: number, centerY: number, width: number, height: number, visualAssetId: string): void {
  const colors: Readonly<Record<string, number>> = {
    BRO001: 0xd9a84e, BRO002: 0xf0dfb7, BRO003: 0xe8d8ac, BRO004: 0xd8bd78,
    BRO005: 0xc89448, BRO006: 0xb7783f, BRO007: 0xdcc987, BRO008: 0x99613a,
  };
  const color = colors[visualAssetId] ?? colors.BRO001!;
  const soup = new Graphics()
    .ellipse(centerX, centerY, width * 0.5, height * 0.5).fill({ color })
    .ellipse(centerX - width * 0.08, centerY - height * 0.12, width * 0.29, height * 0.12)
    .fill({ color: 0xfff4d1, alpha: 0.12 });
  app.stage.addChild(soup);
}

function drawFallbackNoodles(app: Application, centerX: number, centerY: number, size: number): void {
  const noodles = new Graphics();
  const left = centerX - size * 0.18;
  const right = centerX + size * 0.18;
  const stroke = { color: 0xf4d16f, width: Math.max(2, size * 0.012), cap: "round" as const };
  for (let row = -3; row <= 3; row += 1) {
    const y = centerY + row * size * 0.026;
    noodles.moveTo(left, y)
      .bezierCurveTo(centerX - size * 0.08, y - size * 0.055, centerX - size * 0.04, y + size * 0.055, centerX, y)
      .bezierCurveTo(centerX + size * 0.04, y - size * 0.055, centerX + size * 0.08, y + size * 0.055, right, y)
      .stroke(stroke);
  }
  app.stage.addChild(noodles);
}

function drawFallbackBowlFront(app: Application, left: number, top: number, width: number, height: number, centerX: number): void {
  const front = new Graphics()
    .moveTo(left + width * 0.025, top + height * 0.57)
    .quadraticCurveTo(centerX, top + height * 0.95, left + width * 0.975, top + height * 0.57)
    .lineTo(left + width * 0.91, top + height * 0.9)
    .quadraticCurveTo(centerX, top + height * 1.04, left + width * 0.09, top + height * 0.9)
    .closePath()
    .fill({ color: 0x315887 })
    .stroke({ color: 0x153968, width: Math.max(2, height * 0.012) });
  front.moveTo(left + width * 0.04, top + height * 0.595)
    .quadraticCurveTo(centerX, top + height * 0.97, left + width * 0.96, top + height * 0.595)
    .stroke({ color: 0xf0e4c4, width: Math.max(2, height * 0.018) });
  app.stage.addChild(front);
}

function fallbackToppingColor(slot: RecipeSlot): number {
  const preparedColors: Readonly<Record<string, number>> = {
    TOP001: 0xcba76d,
    TOP002: 0xc8752f,
    TOP005: 0xc94735,
    TOP008: 0x518a45,
  };
  const preparedColor = slot.visualAssetId ? preparedColors[slot.visualAssetId] : undefined;
  return preparedColor ?? (slot.variantState === "roasted" ? 0xc8752f : 0x9a8063);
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
