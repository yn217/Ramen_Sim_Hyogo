import { useEffect, useRef, useState, type DragEvent } from "react";
import { Application, Assets, Container, Ellipse, Graphics, Sprite, type FederatedPointerEvent, type Texture, type Ticker } from "pixi.js";
import type { PrototypeRecipe, RecipeSlot } from "../../systems/cooking/prototype/index.js";
import type { DragPlacement } from "../../systems/plating/interaction/pointer-drag.js";
import type { PlatingDragRelease } from "../../core/application/prototype-plating-drag.js";
import type { EllipseMask, Point2 } from "../../systems/plating/geometry/ellipse-mask.js";
import type { ViewportRect } from "../../systems/plating/geometry/coordinate-transform.js";
import { createFootprintContainmentTester, type PlatingFootprint } from "../../systems/plating/geometry/arrangement-geometry.js";
import { createSpriteFootprintHitTester } from "../../systems/plating/geometry/normalized-mask.js";
import { BROTH_SURFACE_SCALE, bowlBrothSurfaceInCanvas, bowlLiquidSurfaceInCanvas, bowlOpeningInCanvas, bowlOpeningSize, bowlOpeningViewport, fitAlphaContentToRect, fitObliqueDish, noodleSpriteSize, obliqueBowlArtBounds, placementMaskForVessel, projectBowlPoint, tastingSteamAnchorsInCanvas } from "./plating-canvas-geometry.js";
import { resolveBrothAsset, resolveEffectAsset, resolveNoodleAsset, resolveNoodleSoupComposite, resolveToppingAsset, resolveVesselLayerAsset } from "./plating-asset-resolver.js";
import { surfaceRegionRenderScaleForRole, surfaceRegionRendersAboveFrontRim } from "./multi-surface-vessel.js";
import { startTastingReveal } from "./tasting-reveal-fx.js";
import { startPlatingMotion, type PlatingMotionPose } from "./plating-motion.js";
import type { TastingStageProps } from "./tasting-presentation.js";
import { prototypeFootprintCatalog, prototypePlatingFootprintFor, prototypeVessel, prototypeVesselForId } from "./prototype-data.js";

const tastingSteamAssetUrl = resolveEffectAsset("FX001")!;
import { createAsyncResourceCache } from "./async-resource-cache.js";

export interface PlatingCanvasProps {
  recipe: PrototypeRecipe;
  /** Read-only cinematic presentation after a tasting has already committed. */
  presentationMode?: "editing" | "tasting";
  tastingStage?: TastingStageProps;
  selectedSlotId: number | null;
  vesselMask: EllipseMask;
  vesselLabel: string;
  compositePendingLabel: string;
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
  liftParts: DragLiftParts | null;
  liftTicker: ((ticker: Ticker) => void) | null;
  liftElapsedMs: number;
  selectionGizmo: Container | null;
};

type DragLiftParts = { art: Container; shadow: Graphics; offsetY: number };
type InvalidDropFeedback = { topping: Container; marker: Graphics; origin: Point2; vesselId: string; ticker: (ticker: Ticker) => void };
type DropSettleAnimation = { visual: Container; ticker: (ticker: Ticker) => void };
type ToppingVisualSnapshot = {
  ingredientId: string; variantState: string; visualAssetId: string | null; texture: Texture | null;
  pose: PlatingMotionPose; targetPose: PlatingMotionPose;
  recipeId: string; vesselId: string; width: number; height: number;
  cancelMotion?: () => void;
};
type CookingTransition = { ingredientId: string; variantState: string; visualAssetId: string | null; fromTexture: Texture; startedAt: number };
type CookingTransitionAnimation = { ticker: (ticker: Ticker) => void };
type TastingRevealHandle = { dispose: () => void; runId: number; readonly completed: boolean; readonly elapsedMs: number };
type BrothVisualSnapshot = { visualAssetId: string; techniqueId: string | null; texture: Texture | null };
type BrothTransition =
  | { kind: "crossfade"; fromVisualAssetId: string; targetVisualAssetId: string; fromTexture: Texture; startedAt: number }
  | { kind: "fill"; targetVisualAssetId: string; startedAt: number };

const loadDishTexture = createAsyncResourceCache<Texture>((url) => Assets.load<Texture>(url));
let reusablePixiApplication: Application | null = null;
let reusablePixiApplicationExpiry: number | null = null;
const PIXI_APPLICATION_IDLE_TTL_MS = 120_000;

function recyclePixiApplication(app: Application): void {
  app.ticker.stop();
  // Pixi's resize plugin accepts null to detach its global resize listener; its 8.22 typings omit null.
  Reflect.set(app, "resizeTo", null);
  app.stage.removeChildren().forEach((child) => child.destroy({ children: true }));
  app.canvas.remove();
  if (reusablePixiApplicationExpiry !== null) window.clearTimeout(reusablePixiApplicationExpiry);
  reusablePixiApplication?.destroy({ removeView: true }, { children: true });
  reusablePixiApplication = app;
  reusablePixiApplicationExpiry = window.setTimeout(() => {
    if (reusablePixiApplication !== app) return;
    reusablePixiApplication = null;
    reusablePixiApplicationExpiry = null;
    app.destroy({ removeView: true }, { children: true });
  }, PIXI_APPLICATION_IDLE_TTL_MS);
}

/** Pixi owns only the dish drawing and pointer surface; recipe edits return through callbacks. */
export function PlatingCanvas(props: PlatingCanvasProps) {
  const selectedVessel = prototypeVesselForId(props.recipe.vesselId);
  const compositePending = Boolean(selectedVessel)
    && selectedVessel?.id !== "vessel.tsukemen_set"
    && !resolveNoodleSoupComposite(props.recipe.vesselId, props.recipe.broth.visualAssetId, props.recipe.noodles.visualAssetId);
  const hostRef = useRef<HTMLDivElement>(null);
  const [dropActive, setDropActive] = useState(false);
  const appRef = useRef<Application | null>(null);
  const dishTexturesRef = useRef<ReadonlyMap<string, Texture> | null>(null);
  const settledTextureRevisionRef = useRef<string | null>(null);
  const textureLoadRevisionRef = useRef(0);
  const dragRef = useRef<DragState | null>(null);
  const invalidFeedbackRef = useRef(new Map<number, InvalidDropFeedback>());
  const pendingSettleFrameRef = useRef<number | null>(null);
  const settleAnimationsRef = useRef(new Map<number, DropSettleAnimation>());
  const toppingSnapshotsRef = useRef(new Map<number, ToppingVisualSnapshot>());
  const cookingTransitionsRef = useRef(new Map<number, CookingTransition>());
  const cookingTransitionAnimationsRef = useRef(new Map<number, CookingTransitionAnimation>());
  const brothSnapshotRef = useRef<BrothVisualSnapshot | null>(null);
  const brothTransitionRef = useRef<BrothTransition | null>(null);
  const brothTransitionTickerRef = useRef<((ticker: Ticker) => void) | null>(null);
  const tastingRevealRef = useRef<TastingRevealHandle | null>(null);
  const toppingsRef = useRef(new Map<number, Container>());
  const toppingVisualsRef = useRef(new Map<number, Container>());
  const originRef = useRef(new Map<number, Point2>());
  const callbacksRef = useRef(props);
  const renderPropsRef = useRef(props);
  callbacksRef.current = props;
  renderPropsRef.current = props;
  const recipeId = props.recipe.id;
  const brothVisualAssetId = props.recipe.broth.visualAssetId;
  const noodleVisualAssetId = props.recipe.noodles.visualAssetId;
  const textureRevision = dishTextureRevision(props.recipe, props.presentationMode === "tasting");
  const renderRevision = JSON.stringify({
    recipeId,
    presentationMode: props.presentationMode ?? "editing",
    tastingPhase: props.tastingStage?.phase,
    tastingRunId: props.tastingStage?.runId,
    tastingReducedMotion: props.tastingStage?.reducedMotion,
    brothVisualAssetId,
    brothTechniqueIds: props.recipe.broth.sourceItems.map((item) => item.techniqueId),
    noodleVisualAssetId,
    vesselId: props.recipe.vesselId,
    vesselMask: props.vesselMask,
    slots: props.recipe.slots.map((slot) => slot ? {
      slotId: slot.slotId,
      ingredientId: slot.ingredientId,
      variantState: slot.variantState,
      visualAssetId: slot.visualAssetId,
      placement: slot.placement,
    } : null),
  });

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    let cancelled = false;
    let initialized = false;
    let released = false;
    let cleanupResize = () => {};
    const reusedApplication = reusablePixiApplication !== null;
    const app = reusablePixiApplication ?? new Application();
    reusablePixiApplication = null;
    if (reusablePixiApplicationExpiry !== null) window.clearTimeout(reusablePixiApplicationExpiry);
    reusablePixiApplicationExpiry = null;

    const onMove = (event: FederatedPointerEvent) => {
      const drag = dragRef.current;
      const native = event.nativeEvent as PointerEvent;
      if (!drag || native.pointerId !== drag.pointerId) return;
      const point = { x: native.clientX, y: native.clientY };
      const placement = callbacksRef.current.onDragMove(point);
      drag.lastPlacement = placement;
      const snapshot = toppingSnapshotsRef.current.get(drag.slotId);
      if (snapshot) snapshot.pose = { ...placement };
      const topping = toppingsRef.current.get(drag.slotId);
      if (topping) {
        topping.position.set(...projectCanvasPoint(placement, app.screen.width, app.screen.height, callbacksRef.current.recipe.vesselId));
        drag.selectionGizmo?.position.copyFrom(topping.position);
      }
      drag.invalidMarker.visible = !drag.containsPlacement(placement);
    };

    const finishDrag = (event: FederatedPointerEvent) => {
      const native = event.nativeEvent as PointerEvent;
      const drag = dragRef.current;
      if (!drag || native.pointerId !== drag.pointerId) return;
      dragRef.current = null;
      host.dataset.dragActive = "false";
      stopDragLift(app, drag);
      // Pointer-up can arrive without a final move event; use its coordinates as the last preview.
      drag.lastPlacement = callbacksRef.current.onDragMove({ x: native.clientX, y: native.clientY });
      const displayed = toppingSnapshotsRef.current.get(drag.slotId);
      if (displayed) displayed.pose = { ...drag.lastPlacement };
      const withinVessel = drag.containsPlacement(drag.lastPlacement);
      drag.invalidMarker.visible = !withinVessel;
      const result = callbacksRef.current.onDragEnd();
      if (!result.accepted) {
        if (displayed) displayed.pose = { ...displayed.targetPose };
        const origin = originRef.current.get(drag.slotId);
        const topping = toppingsRef.current.get(drag.slotId);
        if (origin && topping) {
          topping.position.set(...projectCanvasPoint(origin, app.screen.width, app.screen.height, callbacksRef.current.recipe.vesselId));
          drag.selectionGizmo?.position.copyFrom(topping.position);
          startInvalidDropFeedback(app, host, invalidFeedbackRef.current, drag.slotId, topping, drag.invalidMarker, origin, callbacksRef.current.recipe.vesselId);
        }
      } else if (result.changed) {
        if (pendingSettleFrameRef.current !== null) cancelAnimationFrame(pendingSettleFrameRef.current);
        const originalTopping = toppingsRef.current.get(drag.slotId);
        let waitFrames = 0;
        const waitForCommittedRender = () => {
          const committedTopping = toppingsRef.current.get(drag.slotId);
          const committedVisual = toppingVisualsRef.current.get(drag.slotId);
          if (committedTopping && committedVisual && committedTopping !== originalTopping) {
            pendingSettleFrameRef.current = null;
            startDropSettleAnimation(app, host, settleAnimationsRef.current, drag.slotId, committedVisual);
            return;
          }
          if (waitFrames++ < 4) pendingSettleFrameRef.current = requestAnimationFrame(waitForCommittedRender);
          else {
            pendingSettleFrameRef.current = null;
            if (committedVisual) startDropSettleAnimation(app, host, settleAnimationsRef.current, drag.slotId, committedVisual);
          }
        };
        pendingSettleFrameRef.current = requestAnimationFrame(waitForCommittedRender);
      }
      if (result.accepted) drag.invalidMarker.visible = false;
      callbacksRef.current.onSelectSlot(drag.slotId);
      try { app.canvas.releasePointerCapture(native.pointerId); } catch { /* capture may already be released */ }
    };

    const cancelDrag = (event: FederatedPointerEvent) => {
      const native = event.nativeEvent as PointerEvent;
      const drag = dragRef.current;
      if (!drag || native.pointerId !== drag.pointerId) return;
      dragRef.current = null;
      host.dataset.dragActive = "false";
      stopDragLift(app, drag);
      callbacksRef.current.onDragCancel();
      const snapshot = toppingSnapshotsRef.current.get(drag.slotId);
      if (snapshot) snapshot.pose = { ...snapshot.targetPose };
      drag.invalidMarker.visible = false;
      const origin = originRef.current.get(drag.slotId);
      const topping = toppingsRef.current.get(drag.slotId);
      if (origin && topping) {
        topping.position.set(...projectCanvasPoint(origin, app.screen.width, app.screen.height, callbacksRef.current.recipe.vesselId));
        drag.selectionGizmo?.position.copyFrom(topping.position);
      }
    };

    const releaseApplication = (reuse: boolean) => {
      if (released) return;
      released = true;
      cleanupResize();
      if (initialized) {
        app.stage.off("globalpointermove", onMove);
        app.stage.off("pointerup", finishDrag);
        app.stage.off("pointerupoutside", finishDrag);
        app.stage.off("pointercancel", cancelDrag);
      }
      if (appRef.current === app) appRef.current = null;
      if ((initialized || reusedApplication) && reuse) {
        recyclePixiApplication(app);
      } else {
        // Application.init can reject before its renderer/stage become usable.
        try { app.destroy({ removeView: true }, { children: true }); } catch { /* partial init has nothing further to release */ }
      }
    };

    const applicationReady = reusedApplication ? Promise.resolve() : app.init({
      backgroundAlpha: 0,
      antialias: true,
      autoDensity: true,
      resolution: Math.min(window.devicePixelRatio || 1, 2),
      resizeTo: host,
    });
    void applicationReady.then(async () => {
      if (cancelled) {
        releaseApplication(reusedApplication);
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
      host.dataset.dragActive = "false";
      host.dataset.settleActive = "false";
      if (reusedApplication) {
        app.resizeTo = host;
        app.ticker.start();
      }
      host.dataset.toppingsLoaded = "false";
      const textureLoadRevision = ++textureLoadRevisionRef.current;
      const textureByUrl = await loadDishTextures(renderPropsRef.current.recipe, renderPropsRef.current.presentationMode === "tasting");
      if (cancelled) return;
      if (textureLoadRevision !== textureLoadRevisionRef.current) {
        recordDiscardedTextureLoad(host);
        return;
      }
      dishTexturesRef.current = textureByUrl;
      settledTextureRevisionRef.current = dishTextureRevision(renderPropsRef.current.recipe, renderPropsRef.current.presentationMode === "tasting");
      updateTextureStatus(host, renderPropsRef.current.recipe, textureByUrl);
      reportTastingStageFailure(host, renderPropsRef.current, textureByUrl);
      const vessel = prototypeVesselForId(renderPropsRef.current.recipe.vesselId);
      const bowlAssetUrl = vessel ? resolveVesselLayerAsset(vessel.visualAssetId) : undefined;
      const hasBowlTexture = bowlAssetUrl !== undefined && textureByUrl.has(bowlAssetUrl);
      host.dataset.bowlLoaded = String(hasBowlTexture);
      host.dataset.bowlFallback = String(!hasBowlTexture);
      if (vessel) delete host.dataset.vesselError;
      else host.dataset.vesselError = "unsupported_vessel";
      host.dataset.ready = "true";
      host.dataset.toppingsLoaded = "true";
      host.dataset.dishAssetsLoaded = "true";
      drawDish(app, host, renderPropsRef.current, textureByUrl, toppingsRef, toppingVisualsRef, originRef, dragRef, invalidFeedbackRef, settleAnimationsRef, toppingSnapshotsRef, cookingTransitionsRef, cookingTransitionAnimationsRef, brothSnapshotRef, brothTransitionRef, brothTransitionTickerRef, tastingRevealRef);

      // resizeTo updates the renderer's screen, not the dimensions baked into Graphics.
      // Observe the host (including layout-only changes) and redraw in the new coordinate
      // space using the newest recipe/selection props.
      let resizeFrame = 0;
      let previousSize = { width: host.clientWidth, height: host.clientHeight };
      const cancelActiveDrag = () => {
        const drag = dragRef.current;
        if (!drag) return;
        dragRef.current = null;
        host.dataset.dragActive = "false";
        stopDragLift(app, drag);
        callbacksRef.current.onDragCancel();
        const snapshot = toppingSnapshotsRef.current.get(drag.slotId);
        if (snapshot) snapshot.pose = { ...snapshot.targetPose };
        drag.invalidMarker.visible = false;
        const origin = originRef.current.get(drag.slotId);
        const topping = toppingsRef.current.get(drag.slotId);
        if (origin && topping) {
          topping.position.set(...projectCanvasPoint(origin, app.screen.width, app.screen.height, callbacksRef.current.recipe.vesselId));
          drag.selectionGizmo?.position.copyFrom(topping.position);
        }
        try { app.canvas.releasePointerCapture(drag.pointerId); } catch { /* capture may already be released */ }
      };
      const scheduleRedraw = () => {
        if (resizeFrame) cancelAnimationFrame(resizeFrame);
        resizeFrame = requestAnimationFrame(() => {
          resizeFrame = 0;
          if (!cancelled && appRef.current === app) {
            const latestTextures = dishTexturesRef.current;
            if (latestTextures) drawDish(app, host, renderPropsRef.current, latestTextures, toppingsRef, toppingVisualsRef, originRef, dragRef, invalidFeedbackRef, settleAnimationsRef, toppingSnapshotsRef, cookingTransitionsRef, cookingTransitionAnimationsRef, brothSnapshotRef, brothTransitionRef, brothTransitionTickerRef, tastingRevealRef);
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
      // React already exposes the saved preference on its screen root. Observe
      // that presentation boundary rather than maintaining a second settings store.
      const motionRoot = host.closest("[data-reduced-motion]");
      const motionObserver = new MutationObserver(scheduleRedraw);
      if (motionRoot) motionObserver.observe(motionRoot, { attributes: true, attributeFilter: ["data-reduced-motion"] });
      const motionMedia = window.matchMedia("(prefers-reduced-motion: reduce)");
      motionMedia.addEventListener("change", scheduleRedraw);
      app.renderer.on("resize", cancelActiveDrag);
      app.renderer.on("resize", scheduleRedraw);
      // If the browser takes pointer capture away mid-drag (alt-tab, system gesture), cancel instead of leaving a stuck drag.
      const cancelOnLostCapture = (event: PointerEvent) => { if (dragRef.current?.pointerId === event.pointerId) cancelActiveDrag(); };
      app.canvas.addEventListener("lostpointercapture", cancelOnLostCapture);

      cleanupResize = () => {
        resizeObserver.disconnect();
        motionObserver.disconnect();
        motionMedia.removeEventListener("change", scheduleRedraw);
        app.renderer.off("resize", cancelActiveDrag);
        app.renderer.off("resize", scheduleRedraw);
        app.canvas.removeEventListener("lostpointercapture", cancelOnLostCapture);
        if (resizeFrame) cancelAnimationFrame(resizeFrame);
      };
    }).catch((error: unknown) => {
      releaseApplication(false);
      if (!cancelled) {
        host.dataset.error = error instanceof Error ? error.message : "renderer_init_failed";
        renderPropsRef.current.tastingStage?.onStageFailed?.();
      }
    });

    return () => {
      cancelled = true;
      for (const snapshot of toppingSnapshotsRef.current.values()) snapshot.cancelMotion?.();
      const drag = dragRef.current;
      if (drag) {
          callbacksRef.current.onDragCancel();
          drag.invalidMarker.visible = false;
        host.dataset.dragActive = "false";
        stopDragLift(app, drag);
          const origin = originRef.current.get(drag.slotId);
          const topping = toppingsRef.current.get(drag.slotId);
          if (origin && topping) topping.position.set(...projectCanvasPoint(origin, app.screen.width, app.screen.height, callbacksRef.current.recipe.vesselId));
      }
      clearInvalidDropFeedback(app, invalidFeedbackRef.current);
      clearDropSettleAnimations(app, host, settleAnimationsRef.current);
      clearCookingTransitionAnimations(app, host, cookingTransitionAnimationsRef.current);
      clearBrothTransitionAnimation(app, host, brothTransitionTickerRef);
      tastingRevealRef.current?.dispose();
      tastingRevealRef.current = null;
      if (pendingSettleFrameRef.current !== null) cancelAnimationFrame(pendingSettleFrameRef.current);
      dragRef.current = null;
      if (initialized) releaseApplication(true);
    };
  }, []);

  useEffect(() => {
    const app = appRef.current;
    if (!app?.renderer) return;
    let cancelled = false;
    const host = hostRef.current;
    if (host) host.dataset.toppingsLoaded = "false";
    const textureLoadRevision = ++textureLoadRevisionRef.current;
    void loadDishTextures(renderPropsRef.current.recipe, renderPropsRef.current.presentationMode === "tasting").then((textures) => {
      if (cancelled || appRef.current !== app) return;
      if (textureLoadRevision !== textureLoadRevisionRef.current) {
        if (host) recordDiscardedTextureLoad(host);
        return;
      }
      dishTexturesRef.current = textures;
      settledTextureRevisionRef.current = textureRevision;
      if (host) {
        updateTextureStatus(host, renderPropsRef.current.recipe, textures);
        reportTastingStageFailure(host, renderPropsRef.current, textures);
        host.setAttribute("data-toppings-loaded", "true");
      }
      if (host) drawDish(app, host, renderPropsRef.current, textures, toppingsRef, toppingVisualsRef, originRef, dragRef, invalidFeedbackRef, settleAnimationsRef, toppingSnapshotsRef, cookingTransitionsRef, cookingTransitionAnimationsRef, brothSnapshotRef, brothTransitionRef, brothTransitionTickerRef, tastingRevealRef);
    }).catch(() => {
      if (!cancelled && hostRef.current) {
        hostRef.current.dataset.textureError = "ingredient_asset_load_failed";
        renderPropsRef.current.tastingStage?.onStageFailed?.();
      }
    });
    return () => { cancelled = true; };
    // Reload image data only when the rendered asset set changes.
  }, [textureRevision]);

  useEffect(() => {
    const app = appRef.current;
    const textures = dishTexturesRef.current;
    if (!app?.renderer || !textures || settledTextureRevisionRef.current !== textureRevision) return;
    const host = hostRef.current;
    if (host) drawDish(app, host, renderPropsRef.current, textures, toppingsRef, toppingVisualsRef, originRef, dragRef, invalidFeedbackRef, settleAnimationsRef, toppingSnapshotsRef, cookingTransitionsRef, cookingTransitionAnimationsRef, brothSnapshotRef, brothTransitionRef, brothTransitionTickerRef, tastingRevealRef);
  }, [renderRevision, props.selectedSlotId, textureRevision]);

  const onDragOver = (event: DragEvent<HTMLDivElement>) => {
    if (props.presentationMode === "tasting") return;
    if (!event.dataTransfer.types.includes("application/x-ramen-ingredient")) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = "copy";
    setDropActive(true);
  };
  const onDrop = (event: DragEvent<HTMLDivElement>) => {
    if (props.presentationMode === "tasting") return;
    if (!event.dataTransfer.types.includes("application/x-ramen-ingredient")) return;
    event.preventDefault();
    setDropActive(false);
    const ingredientId = event.dataTransfer.getData("application/x-ramen-ingredient");
    const host = hostRef.current;
    if (!ingredientId || !host) return;
    const rect = host.getBoundingClientRect();
    const vessel = prototypeVesselForId(callbacksRef.current.recipe.vesselId);
    const canvasViewport = { left: rect.left, top: rect.top, width: rect.width, height: rect.height };
    callbacksRef.current.onDropIngredient?.(
      ingredientId,
      { x: event.clientX, y: event.clientY },
      bowlOpeningViewport(canvasViewport, vessel),
    );
  };

  return <div className={`dish-canvas ${dropActive ? "is-drop-target" : ""}`} ref={hostRef}
    aria-label={compositePending ? `${props.vesselLabel}. ${props.compositePendingLabel}` : props.vesselLabel} role="img"
    style={compositePending ? { position: "relative" } : undefined}
    data-noodle-soup-composite-pending={compositePending ? "true" : undefined}
    onDragOver={onDragOver} onDragLeave={() => setDropActive(false)} onDrop={onDrop}>
    {compositePending && <span aria-hidden="true" data-role="noodle-soup-composite-pending" style={{
      position: "absolute", zIndex: 1, top: "5%", left: "50%", transform: "translateX(-50%)",
      maxWidth: "94%", padding: "0.45em 0.8em", border: "1px solid rgba(96, 58, 31, 0.68)",
      borderRadius: "999px", background: "rgba(247, 228, 191, 0.94)", color: "#59391f",
      font: "600 clamp(12px, 1.3vw, 18px)/1.2 sans-serif", textAlign: "center", whiteSpace: "nowrap",
      pointerEvents: "none", boxShadow: "0 2px 8px rgba(35, 20, 11, 0.3)",
    }}>{props.compositePendingLabel}</span>}
  </div>;
}

function drawDish(
  app: Application,
  host: HTMLDivElement,
  props: PlatingCanvasProps,
  dishTextures: ReadonlyMap<string, Texture>,
  toppingsRef: { current: Map<number, Container> },
  toppingVisualsRef: { current: Map<number, Container> },
  originRef: { current: Map<number, Point2> },
  dragRef: { current: DragState | null },
  invalidFeedbackRef: { current: Map<number, InvalidDropFeedback> },
  settleAnimationsRef: { current: Map<number, DropSettleAnimation> },
  toppingSnapshotsRef: { current: Map<number, ToppingVisualSnapshot> },
  cookingTransitionsRef: { current: Map<number, CookingTransition> },
  cookingTransitionAnimationsRef: { current: Map<number, CookingTransitionAnimation> },
  brothSnapshotRef: { current: BrothVisualSnapshot | null },
  brothTransitionRef: { current: BrothTransition | null },
  brothTransitionTickerRef: { current: ((ticker: Ticker) => void) | null },
  tastingRevealRef: { current: TastingRevealHandle | null },
): void {
  // Preserve the displayed interpolation point before old scene objects are destroyed.
  const previousDisplays = new Map([...toppingSnapshotsRef.current].map(([id, snapshot]) =>
    [id, { ...snapshot, pose: { ...snapshot.pose } }] as const));
  const wasDragging = dragRef.current !== null;
  for (const snapshot of toppingSnapshotsRef.current.values()) snapshot.cancelMotion?.();
  for (const id of toppingSnapshotsRef.current.keys()) {
    if (!props.recipe.slots[id]) toppingSnapshotsRef.current.delete(id);
  }
  host.dataset.platingMotionActive = "false";
  const priorTastingReveal = tastingRevealRef.current;
  const tastingRunId = props.tastingStage?.runId ?? 0;
  const completedRunId = priorTastingReveal?.completed ? priorTastingReveal.runId : null;
  const preservedTastingElapsedMs = priorTastingReveal?.runId === tastingRunId ? priorTastingReveal.elapsedMs : 0;
  const tastingStaticFallback = reportTastingStageFailure(host, props, dishTextures);
    // Rebuilding the Pixi scene destroys the display objects held by an active drag.
    // Cancel the matching domain gesture first, then restore its visual origin.
    const activeDrag = dragRef.current;
    if (activeDrag) {
      dragRef.current = null;
      props.onDragCancel();
      activeDrag.invalidMarker.visible = false;
      host.dataset.dragActive = "false";
      stopDragLift(app, activeDrag);
      const origin = originRef.current.get(activeDrag.slotId);
      const topping = toppingsRef.current.get(activeDrag.slotId);
      if (origin && topping) topping.position.set(...projectCanvasPoint(origin, app.screen.width, app.screen.height, props.recipe.vesselId));
    }
  clearInvalidDropFeedback(app, invalidFeedbackRef.current);
  clearDropSettleAnimations(app, host, settleAnimationsRef.current);
  clearCookingTransitionAnimations(app, host, cookingTransitionAnimationsRef.current);
  clearBrothTransitionAnimation(app, host, brothTransitionTickerRef);
  tastingRevealRef.current?.dispose();
  tastingRevealRef.current = null;
  app.stage.removeChildren().forEach((child) => child.destroy({ children: true }));
  const width = app.screen.width;
  const height = app.screen.height;
  // Keep the oblique vessel at its authored ratio as the Pixi stage changes shape.
  const vessel = prototypeVesselForId(props.recipe.vesselId);
  if (!vessel) {
    host.dataset.vesselError = "unsupported_vessel";
    props.tastingStage?.onStageFailed?.();
    toppingsRef.current = new Map();
    toppingVisualsRef.current = new Map();
    originRef.current = new Map();
    return;
  }
  delete host.dataset.vesselError;
  const vesselPlacementMask = placementMaskForVessel(vessel, props.vesselMask);
  const toppingsAboveFrontRim = surfaceRegionRendersAboveFrontRim(vessel.surfaceRegions, "toppings");
  const bowlAssetUrl = resolveVesselLayerAsset(vessel.visualAssetId);
  const underlayAssetUrl = vessel.underlayAssetId ? resolveVesselLayerAsset(vessel.underlayAssetId) : undefined;
  const bowlFrontAssetUrl = vessel.frontOcclusionMaskAssetId ? resolveVesselLayerAsset(vessel.frontOcclusionMaskAssetId) : undefined;
  const artBounds = obliqueBowlArtBounds(vessel);
  const dishLayout = fitObliqueDish(width, height, vessel);
  const size = dishLayout.scale;
  const cx = dishLayout.centerX;
  const openingSize = bowlOpeningSize(width, height, vessel);
  const liquidSurface = bowlLiquidSurfaceInCanvas(width, height, vessel);
  const liquidSurfaceSize = { width: liquidSurface.width, height: liquidSurface.height };
  // Keep the liquid surface slightly fuller than the topping placement plane.
  const brothSurface = bowlBrothSurfaceInCanvas(width, height, BROTH_SURFACE_SCALE, vessel);
  const brothSurfaceSize = { width: brothSurface.width, height: brothSurface.height };
  const foodY = dishLayout.foodCenterY;
  // Ordinary ramen uses exactly one authored soup+noodle image. Only the
  // dedicated tsukemen set has physically separate noodle and dipping bowls.
  const isTsukemenSet = vessel.id === "vessel.tsukemen_set";
  if (isTsukemenSet) {
    delete host.dataset.noodleSoupCompositeAsset;
    delete host.dataset.noodleSoupCompositeStatus;
    delete host.dataset.noodleSoupGeometryMask;
    delete host.dataset.noodleSoupGeometryMaskStatus;
  }
  const brothAsset = resolveBrothAsset(props.recipe.broth.visualAssetId);
  const noodleAssetUrl = resolveNoodleAsset(props.recipe.noodles.visualAssetId);
  const compositeAsset = isTsukemenSet ? undefined : resolveNoodleSoupComposite(vessel.id, props.recipe.broth.visualAssetId, props.recipe.noodles.visualAssetId);
  const compositeTexture = compositeAsset ? dishTextures.get(compositeAsset.url) : undefined;
  const compositeGeometryMaskTexture = compositeAsset?.geometryMask ? dishTextures.get(compositeAsset.geometryMask.url) : undefined;
  if (props.presentationMode === "tasting") host.dataset.tastingSteamLoaded = String(dishTextures.has(tastingSteamAssetUrl));
  else delete host.dataset.tastingSteamLoaded;
  const brothTexture = isTsukemenSet ? dishTextures.get(brothAsset.url) : undefined;
  const previousBroth = brothSnapshotRef.current;
  const currentBrothTechniqueId = props.recipe.broth.sourceItems[0]?.techniqueId ?? null;
  const clearStockJustApplied = previousBroth?.techniqueId !== "tech.clear_stock" && currentBrothTechniqueId === "tech.clear_stock";
  if (isTsukemenSet && previousBroth && clearStockJustApplied && brothTexture && !reducedCookingMotion(host)) {
    const startedAt = performance.now();
    brothTransitionRef.current = previousBroth.visualAssetId !== props.recipe.broth.visualAssetId && previousBroth.texture
      ? {
        kind: "crossfade",
        fromVisualAssetId: previousBroth.visualAssetId,
        targetVisualAssetId: props.recipe.broth.visualAssetId,
        fromTexture: previousBroth.texture,
        startedAt,
      }
      : { kind: "fill", targetVisualAssetId: props.recipe.broth.visualAssetId, startedAt };
  }
  brothSnapshotRef.current = isTsukemenSet ? {
    visualAssetId: props.recipe.broth.visualAssetId,
    techniqueId: currentBrothTechniqueId,
    texture: brothTexture ?? null,
  } : null;
  const noodleTexture = isTsukemenSet ? dishTextures.get(noodleAssetUrl) : undefined;
  const toppingGraphics = new Map<number, Container>();
  const toppingVisuals = new Map<number, Container>();
  const origins = new Map<number, Point2>();

  const bowlTexture = bowlAssetUrl ? dishTextures.get(bowlAssetUrl) : undefined;
  const underlayTexture = underlayAssetUrl ? dishTextures.get(underlayAssetUrl) : undefined;
  const bowlFrontTexture = bowlFrontAssetUrl ? dishTextures.get(bowlFrontAssetUrl) : undefined;
  host.dataset.vesselOcclusionSource = vessel.frontOcclusionMaskPath
    ? "normalized-vector-path"
    : bowlFrontTexture && bowlTexture ? "registered-mask-asset" : bowlTexture ? "same-texture-mask" : "fallback-geometry";
  const addUnderlay = () => {
    if (!underlayTexture) return;
    const underlay = new Sprite(underlayTexture);
    underlay.eventMode = "none";
    underlay.anchor.set(0.5);
    const underlayWidth = size * (vessel.underlayScale ?? 1);
    underlay.width = underlayWidth;
    underlay.height = underlayWidth * underlayTexture.height / underlayTexture.width;
    underlay.position.set(
      cx + size * (vessel.underlayOffset?.x ?? 0),
      dishLayout.bowlCenterY + size * (vessel.underlayOffset?.y ?? 0),
    );
    app.stage.addChild(underlay);
  };
  if (!vessel.underlayAboveVessel) addUnderlay();
  if (bowlTexture) {
    const bowl = new Sprite(bowlTexture);
    bowl.anchor.set(0.5);
    bowl.width = size * artBounds.width;
    bowl.height = size * artBounds.height;
    bowl.position.set(cx, dishLayout.bowlCenterY);
    app.stage.addChild(bowl);
  } else {
    drawFallbackBowlBack(app, cx, dishLayout.bowlCenterY, size * artBounds.width, size * artBounds.height);
  }
  if (vessel.underlayAboveVessel) addUnderlay();

  if (!isTsukemenSet && compositeTexture && compositeAsset
    && (!compositeAsset.geometryMask || compositeGeometryMaskTexture)) {
    const composite = new Sprite(compositeTexture);
    composite.eventMode = "none";
    composite.anchor.set(0.5);
    if (compositeAsset.fitMode === "vessel-canvas") {
      const canvasWidth = size * (compositeAsset.vesselCanvasScale ?? 1);
      composite.width = canvasWidth;
      composite.height = canvasWidth * compositeTexture.height / compositeTexture.width;
      composite.position.set(cx, dishLayout.bowlCenterY + size * (compositeAsset.vesselCanvasOffsetY ?? 0));
    } else {
      const fit = fitAlphaContentToRect({
        centerX: brothSurface.centerX,
        centerY: brothSurface.centerY,
        width: brothSurfaceSize.width,
        height: brothSurfaceSize.height,
      }, compositeAsset.alphaBounds);
      composite.width = fit.width;
      composite.height = fit.height;
      composite.position.set(fit.centerX, fit.centerY);
    }
    if (compositeAsset.geometryMask && compositeGeometryMaskTexture) {
      const geometryMask = new Sprite(compositeGeometryMaskTexture);
      geometryMask.eventMode = "none";
      geometryMask.anchor.set(0.5);
      if (compositeAsset.geometryMask.fitMode === "vessel-canvas") {
        const maskCanvasWidth = size * (compositeAsset.vesselCanvasScale ?? 1);
        geometryMask.width = maskCanvasWidth;
        geometryMask.height = maskCanvasWidth * compositeGeometryMaskTexture.height / compositeGeometryMaskTexture.width;
        geometryMask.position.set(cx, dishLayout.bowlCenterY + size * (compositeAsset.vesselCanvasOffsetY ?? 0));
      } else {
        const maskFit = fitAlphaContentToRect({
          centerX: brothSurface.centerX,
          centerY: brothSurface.centerY,
          width: brothSurfaceSize.width,
          height: brothSurfaceSize.height,
        }, compositeAsset.geometryMask.alphaBounds);
        geometryMask.width = maskFit.width;
        geometryMask.height = maskFit.height;
        geometryMask.position.set(maskFit.centerX, maskFit.centerY);
      }
      composite.mask = geometryMask;
      app.stage.addChild(geometryMask, composite);
      host.dataset.noodleSoupGeometryMask = compositeAsset.geometryMask.assetId;
      delete host.dataset.noodleSoupGeometryMaskStatus;
    } else {
      delete host.dataset.noodleSoupGeometryMask;
      delete host.dataset.noodleSoupGeometryMaskStatus;
      app.stage.addChild(composite);
    }
    host.dataset.noodleSoupCompositeAsset = compositeAsset.id;
    delete host.dataset.noodleSoupCompositeStatus;
  } else if (!isTsukemenSet) {
    delete host.dataset.noodleSoupCompositeAsset;
    delete host.dataset.noodleSoupGeometryMask;
    delete host.dataset.noodleSoupGeometryMaskStatus;
    host.dataset.noodleSoupCompositeStatus = compositeAsset?.geometryMask && !compositeGeometryMaskTexture
      ? "geometry-mask-missing"
      : "missing";
    props.tastingStage?.onStageFailed?.();
  } else if (brothTexture) {
    const broth = new Sprite(brothTexture);
    broth.eventMode = "none";
    broth.anchor.set(0.5);
    const fit = fitAlphaContentToRect({
      centerX: brothSurface.centerX,
      centerY: brothSurface.centerY,
      width: brothSurfaceSize.width,
      height: brothSurfaceSize.height,
    }, brothAsset.alphaBounds);
    broth.width = fit.width;
    broth.height = fit.height;
    broth.position.set(fit.centerX, fit.centerY);
    broth.alpha = 0.38;
    // Some catalog broth textures have square opaque bounds; clip every broth to
    // the same oblique liquid opening so alternate recipes cannot cover the rim.
    const brothMask = new Graphics()
      .ellipse(brothSurface.centerX, brothSurface.centerY, brothSurfaceSize.width / 2, brothSurfaceSize.height / 2)
      .fill({ color: 0xffffff });
    brothMask.eventMode = "none";
    const brothBase = createBrothSurfaceBase(brothSurface, props.recipe.broth.visualAssetId, vessel.brothSurfaceBaseOpacity);
    brothBase.mask = brothMask;
    broth.mask = brothMask;
    app.stage.addChild(brothMask, brothBase, broth);
    const transition = brothTransitionRef.current;
    if (transition?.targetVisualAssetId === props.recipe.broth.visualAssetId) {
      const elapsedMs = performance.now() - transition.startedAt;
      if (elapsedMs < 600 && !reducedCookingMotion(host)) {
        if (transition.kind === "fill") {
          startBrothFillAnimation(app, host, broth, transition, brothTransitionRef, brothTransitionTickerRef);
        } else {
          const fromBounds = resolveBrothAsset(transition.fromVisualAssetId).alphaBounds;
          const previousFit = fitAlphaContentToRect({
            centerX: brothSurface.centerX,
            centerY: brothSurface.centerY,
            width: brothSurfaceSize.width,
            height: brothSurfaceSize.height,
          }, fromBounds);
          const previousBrothSprite = new Sprite(transition.fromTexture);
          previousBrothSprite.eventMode = "none";
          previousBrothSprite.anchor.set(0.5);
          previousBrothSprite.width = previousFit.width;
          previousBrothSprite.height = previousFit.height;
          previousBrothSprite.position.set(previousFit.centerX, previousFit.centerY);
          previousBrothSprite.alpha = 0.34 * (1 - elapsedMs / 600);
          previousBrothSprite.mask = brothMask;
          app.stage.addChild(previousBrothSprite);
          startBrothTransitionAnimation(app, host, previousBrothSprite, transition, brothTransitionRef, brothTransitionTickerRef);
        }
      } else {
        brothTransitionRef.current = null;
      }
    } else if (transition) {
      brothTransitionRef.current = null;
    }
  } else if (isTsukemenSet) {
    brothTransitionRef.current = null;
    drawFallbackBroth(app, brothSurface.centerX, brothSurface.centerY, brothSurfaceSize.width, brothSurfaceSize.height, props.recipe.broth.visualAssetId);
  }
  if (isTsukemenSet && noodleTexture) {
    const noodles = new Sprite(noodleTexture);
    noodles.eventMode = "none";
    noodles.anchor.set(0.5);
    // Preserve the noodle sprite's authored oblique ratio; independent width/height scaling distorted
    // the strands into a flat, overly wide nest. Keep it clipped to the registered liquid ellipse.
    const liquidSurface = bowlLiquidSurfaceInCanvas(width, height, vessel);
    const noodleWidth = liquidSurface.width * surfaceRegionRenderScaleForRole(vessel.surfaceRegions, "noodles");
    const noodleSize = noodleSpriteSize(noodleWidth, noodleTexture.width, noodleTexture.height);
    noodles.width = noodleSize.width;
    noodles.height = noodleSize.height;
    noodles.position.set(liquidSurface.centerX, liquidSurface.centerY + liquidSurface.height * 0.035);
    const noodleMask = new Graphics()
      .ellipse(liquidSurface.centerX, liquidSurface.centerY, liquidSurfaceSize.width / 2, liquidSurfaceSize.height / 2)
      .fill({ color: 0xffffff });
    noodleMask.eventMode = "none";
    noodles.mask = noodleMask;
    app.stage.addChild(noodleMask, noodles);
  } else if (isTsukemenSet) {
    drawFallbackNoodles(app, cx, foodY, size);
  }

  const toppingLayer = new Container();
  toppingLayer.eventMode = "passive";
  const pendingMotions: Array<() => void> = [];
  let movingCount = 0;
  const occupied = props.recipe.slots.filter((slot): slot is RecipeSlot => slot !== null)
    .sort((a, b) => a.placement.y - b.placement.y || a.slotId - b.slotId);
  for (const slot of occupied) {
    const footprint = prototypePlatingFootprintFor(slot, props.recipe.vesselId);
    const footprintWidth = footprint?.width ?? prototypeFootprintCatalog.prototypeRenderBounds.width;
    const footprintHeight = footprint?.height ?? prototypeFootprintCatalog.prototypeRenderBounds.height;
    const containmentFootprint: PlatingFootprint = footprint ?? {
      width: footprintWidth,
      height: footprintHeight,
      mask: { width: 1, height: 1, rows: ["1"] },
    };
    const containsPlacement = createFootprintContainmentTester(containmentFootprint, vesselPlacementMask);
    const assetUrl = resolveToppingAsset(slot);
    const texture = assetUrl ? dishTextures.get(assetUrl) : undefined;
    const previousVisual = toppingSnapshotsRef.current.get(slot.slotId);
    if (previousVisual && previousVisual.ingredientId === slot.ingredientId
      && previousVisual.variantState !== slot.variantState
      && previousVisual.visualAssetId !== slot.visualAssetId
      && previousVisual.texture && texture
      && !reducedCookingMotion(host)) {
      cookingTransitionsRef.current.set(slot.slotId, {
        ingredientId: slot.ingredientId,
        variantState: slot.variantState,
        visualAssetId: slot.visualAssetId,
        fromTexture: previousVisual.texture,
        startedAt: performance.now(),
      });
    }
    const visualSnapshot: ToppingVisualSnapshot = {
      ingredientId: slot.ingredientId,
      variantState: slot.variantState,
      visualAssetId: slot.visualAssetId,
      texture: texture ?? null,
      pose: { ...slot.placement }, targetPose: { ...slot.placement },
      recipeId: props.recipe.id, vesselId: props.recipe.vesselId, width, height,
    };
    toppingSnapshotsRef.current.set(slot.slotId, visualSnapshot);
    // Keep the recipe transform in normalized bowl space: rotate the sprite first,
    // then project that local rotation through the bowl's non-uniform screen scale.
    // Rotating this outer container instead would produce a different footprint
    // whenever the Pixi viewport aspect ratio differs from the bowl opening.
    const topping = new Container();
    const toppingArt = new Container();
    const visualArt = new Container();
    visualArt.eventMode = "none";
    toppingArt.rotation = slot.placement.rotationDeg * Math.PI / 180;
    const alphaHitTest = footprint
      ? createSpriteFootprintHitTester({ mask: footprint.mask, width: footprintWidth, height: footprintHeight })
      : null;
    const hitArea = alphaHitTest
      ? { contains: alphaHitTest }
      : new Ellipse(0, 0, footprintWidth * 0.34, footprintHeight * 0.34);
    toppingArt.hitArea = hitArea;
    toppingArt.eventMode = "static";
    toppingArt.cursor = slot.placement.locked ? "pointer" : "grab";
    if (texture) {
      const sprite = new Sprite(texture);
      sprite.eventMode = "none";
      sprite.anchor.set(0.5);
      sprite.width = footprintWidth;
      sprite.height = footprintHeight;
      // Keep interaction centered on the food, not the transparent square around its artwork.
      sprite.hitArea = hitArea;
      visualArt.addChild(sprite);
      const transition = cookingTransitionsRef.current.get(slot.slotId);
      if (transition && transition.ingredientId === slot.ingredientId
        && transition.variantState === slot.variantState
        && transition.visualAssetId === slot.visualAssetId) {
        const elapsedMs = performance.now() - transition.startedAt;
        if (elapsedMs < 700 && !reducedCookingMotion(host)) {
          const previousSprite = new Sprite(transition.fromTexture);
          previousSprite.eventMode = "none";
          previousSprite.anchor.set(0.5);
          previousSprite.width = footprintWidth;
          previousSprite.height = footprintHeight;
          previousSprite.alpha = 1 - elapsedMs / 700;
          visualArt.addChildAt(previousSprite, 0);
          startCookingTransitionAnimation(app, host, slot.slotId, previousSprite, transition, cookingTransitionsRef.current, cookingTransitionAnimationsRef.current);
        } else {
          cookingTransitionsRef.current.delete(slot.slotId);
        }
      }
    } else {
      const fallback = new Graphics().ellipse(0, 0, footprintWidth * 0.28, footprintHeight * 0.28)
        .fill({ color: fallbackToppingColor(slot) });
      fallback.eventMode = "none";
      visualArt.addChild(fallback);
    }
    if (slot.placement.locked) {
      const lockRing = new Graphics().ellipse(0, 0, footprintWidth * 0.42, footprintHeight * 0.42)
        .stroke({ color: 0x427d85, width: 0.014 });
      lockRing.eventMode = "none";
      visualArt.addChild(lockRing);
    }
    const invalidMarker = new Graphics()
      .ellipse(0, 0, footprintWidth * 0.58, footprintHeight * 0.58)
      .stroke({ color: 0xe34b38, width: 0.018 });
    invalidMarker.visible = false;
    invalidMarker.eventMode = "none";
    visualArt.addChild(invalidMarker);
    toppingArt.addChild(visualArt);
    const liftShadow = new Graphics()
      .ellipse(0, 0, footprintWidth * 0.34, footprintHeight * 0.17).fill({ color: 0x241b12, alpha: 0.07 })
      .ellipse(0, 0, footprintWidth * 0.25, footprintHeight * 0.12).fill({ color: 0x241b12, alpha: 0.09 })
      .ellipse(0, 0, footprintWidth * 0.16, footprintHeight * 0.075).fill({ color: 0x241b12, alpha: 0.08 });
    liftShadow.eventMode = "none";
    // Keep a faint contact shadow at rest so pale ingredients remain legible on
    // light ceramic surfaces; dragging raises the same shadow without changing food state.
    liftShadow.alpha = 0.55;
    liftShadow.visible = true;
    topping.addChild(liftShadow, toppingArt);
    topping.position.set(...projectCanvasPoint(slot.placement, width, height, props.recipe.vesselId));
    // prototypePlatingFootprintFor already applies this vessel's toppings scale
    // to footprintWidth/Height; apply only the player transform here.
    const renderedToppingScale = slot.placement.scale;
    topping.scale.set(openingSize.width * renderedToppingScale, openingSize.height * renderedToppingScale);
    // The topping container is scaled in bowl space; convert the desired screen lift
    // back into its local coordinates so it remains only a few pixels at any zoom.
    const liftParts = { art: visualArt, shadow: liftShadow, offsetY: 4 / Math.max(1, openingSize.height * renderedToppingScale) };
    if (dragRef.current?.slotId === slot.slotId) {
      dragRef.current.liftParts = liftParts;
      applyDragLift(dragRef.current, dragRef.current.liftElapsedMs);
    }
    toppingArt.on("pointerdown", (event: FederatedPointerEvent) => {
      if (props.presentationMode === "tasting") return;
      if (dragRef.current) return;
      const native = event.nativeEvent as PointerEvent;
      const rect = app.canvas.getBoundingClientRect();
      const point = { x: native.clientX, y: native.clientY };
      const displayedPoint = { x: topping.x, y: topping.y };
      // A new gesture takes over from the current displayed position. Other
      // ingredients finish their display-only motion at their committed positions.
      for (const snapshot of toppingSnapshotsRef.current.values()) snapshot.cancelMotion?.();
      const grabPoint = {
        x: point.x + (topping.x - displayedPoint.x) * rect.width / width,
        y: point.y + (topping.y - displayedPoint.y) * rect.height / height,
      };
      if (!props.onDragStart(slot.slotId, grabPoint, bowlOpeningViewport({ left: rect.left, top: rect.top, width: rect.width, height: rect.height }, vessel))) return;
      const preview = props.onDragMove(point);
      visualSnapshot.pose = { ...preview };
      topping.position.set(...projectCanvasPoint(preview, width, height, props.recipe.vesselId));
      if (props.selectedSlotId === slot.slotId) selectionGizmo?.position.copyFrom(topping.position);
      stopInvalidDropFeedback(app, invalidFeedbackRef.current, slot.slotId);
      dragRef.current = {
        slotId: slot.slotId,
        pointerId: native.pointerId,
        lastPlacement: preview,
        containsPlacement,
        invalidMarker,
        liftParts,
        liftTicker: null,
        liftElapsedMs: 0,
        selectionGizmo: props.selectedSlotId === slot.slotId ? selectionGizmo : null,
      };
      host.dataset.dragActive = "true";
      startDragLift(app, dragRef.current, host);
      try { app.canvas.setPointerCapture(native.pointerId); } catch { /* stage events still handle pointer movement */ }
    });
    toppingLayer.addChild(topping);
    toppingGraphics.set(slot.slotId, topping);
    toppingVisuals.set(slot.slotId, visualArt);
    origins.set(slot.slotId, { x: slot.placement.x, y: slot.placement.y });
    const old = previousDisplays.get(slot.slotId);
    if (!wasDragging && props.presentationMode !== "tasting" && !slot.placement.locked && old
      && old.recipeId === props.recipe.id && old.vesselId === props.recipe.vesselId
      && old.width === width && old.height === height
      && old.ingredientId === slot.ingredientId && old.visualAssetId === slot.visualAssetId
      && (old.pose.x !== slot.placement.x || old.pose.y !== slot.placement.y
        || old.pose.rotationDeg !== slot.placement.rotationDeg || old.pose.scale !== slot.placement.scale)) {
      pendingMotions.push(() => {
        movingCount++;
        host.dataset.platingMotionActive = "true";
        let completed = false;
        const cancelMotion = startPlatingMotion(app, old.pose, slot.placement, (pose) => {
          visualSnapshot.pose = { ...pose };
          topping.position.set(...projectCanvasPoint(pose, width, height, props.recipe.vesselId));
          topping.scale.set(openingSize.width * pose.scale, openingSize.height * pose.scale);
          toppingArt.rotation = pose.rotationDeg * Math.PI / 180;
          if (props.selectedSlotId === slot.slotId && selectionGizmo) {
            selectionGizmo.position.copyFrom(topping.position);
            selectionGizmo.scale.copyFrom(topping.scale);
            selectionGizmo.children[0]!.rotation = toppingArt.rotation;
          }
        }, {
          reducedMotion: reducedCookingMotion(host),
          onComplete: () => {
            completed = true;
            movingCount--;
            delete visualSnapshot.cancelMotion;
            host.dataset.platingMotionActive = String(movingCount > 0);
          },
        });
        if (!completed) visualSnapshot.cancelMotion = cancelMotion;
      });
    }
  }
  // Most toppings sit inside the bowl and are occluded by its near rim. A surface
  // such as the divided platter's front garnish well opts into the opposite order.
  if (!toppingsAboveFrontRim) app.stage.addChild(toppingLayer);

  let selectionGizmo: Container | null = null;
  if (props.presentationMode !== "tasting" && props.selectedSlotId !== null) {
    const selected = occupied.find((slot) => slot.slotId === props.selectedSlotId);
    if (selected) {
      const selectedFootprint = prototypePlatingFootprintFor(selected, props.recipe.vesselId);
      const footprintWidth = selectedFootprint?.width ?? prototypeFootprintCatalog.prototypeRenderBounds.width;
      const footprintHeight = selectedFootprint?.height ?? prototypeFootprintCatalog.prototypeRenderBounds.height;
      const ringTransform = new Container();
      ringTransform.position.set(...projectCanvasPoint(selected.placement, width, height, props.recipe.vesselId));
      ringTransform.scale.set(
        openingSize.width * selected.placement.scale,
        openingSize.height * selected.placement.scale,
      );
      const ring = new Graphics()
        .ellipse(0, 0, footprintWidth * 0.56, footprintHeight * 0.56)
        .stroke({ color: 0xf8f1df, width: 0.014 });
      ring.eventMode = "none";
      ringTransform.eventMode = "passive";
      ring.rotation = selected.placement.rotationDeg * Math.PI / 180;
      ringTransform.addChild(ring);
      selectionGizmo = ringTransform;
    }
  }

  // A matching oblique foreground asset covers the near wall after all food layers.
  // The old same-texture mask remains a fallback until this candidate is reviewed.
  const bowlWidth = size * artBounds.width;
  const bowlHeight = size * artBounds.height;
  const bowlLeft = cx - bowlWidth / 2;
  const bowlTop = dishLayout.bowlCenterY - bowlHeight / 2;
  if (vessel.frontOcclusionMaskPath && bowlTexture) {
    const path = vessel.frontOcclusionMaskPath;
    const frontMask = new Graphics().moveTo(
      bowlLeft + path.start.x * bowlWidth,
      bowlTop + path.start.y * bowlHeight,
    );
    for (const curve of path.curves) {
      frontMask.quadraticCurveTo(
        bowlLeft + curve.control.x * bowlWidth,
        bowlTop + curve.control.y * bowlHeight,
        bowlLeft + curve.end.x * bowlWidth,
        bowlTop + curve.end.y * bowlHeight,
      );
    }
    frontMask.lineTo(bowlLeft + bowlWidth, bowlTop + bowlHeight)
      .lineTo(bowlLeft, bowlTop + bowlHeight)
      .closePath()
      .fill({ color: 0xffffff });
    frontMask.eventMode = "none";
    const frontRim = new Sprite(bowlTexture);
    frontRim.eventMode = "none";
    frontRim.anchor.set(0.5);
    frontRim.width = bowlWidth;
    frontRim.height = bowlHeight;
    frontRim.position.set(cx, dishLayout.bowlCenterY);
    frontRim.mask = frontMask;
    app.stage.addChild(frontMask, frontRim);
  } else if (bowlFrontTexture && bowlTexture) {
    const frontMask = new Sprite(bowlFrontTexture);
    frontMask.eventMode = "none";
    frontMask.anchor.set(0.5);
    frontMask.width = bowlWidth;
    frontMask.height = bowlHeight;
    frontMask.position.set(cx, dishLayout.bowlCenterY);
    const frontRim = new Sprite(bowlTexture);
    frontRim.eventMode = "none";
    frontRim.anchor.set(0.5);
    frontRim.width = bowlWidth;
    frontRim.height = bowlHeight;
    frontRim.position.set(cx, dishLayout.bowlCenterY);
    frontRim.mask = frontMask;
    app.stage.addChild(frontMask, frontRim);
  } else if (bowlTexture) {
    const frontMask = new Graphics();
    frontMask.eventMode = "none";
    frontMask
      .moveTo(bowlLeft + bowlWidth * 0.025, bowlTop + bowlHeight * 0.57)
      .quadraticCurveTo(cx, bowlTop + bowlHeight * 0.95, bowlLeft + bowlWidth * 0.975, bowlTop + bowlHeight * 0.57)
      .lineTo(bowlLeft + bowlWidth, bowlTop + bowlHeight)
      .lineTo(bowlLeft, bowlTop + bowlHeight)
      .closePath()
      .fill({ color: 0xffffff });
    const frontRim = new Sprite(bowlTexture);
    frontRim.eventMode = "none";
    frontRim.anchor.set(0.5);
    frontRim.width = bowlWidth;
    frontRim.height = bowlHeight;
    frontRim.position.set(cx, dishLayout.bowlCenterY);
    frontRim.mask = frontMask;
    app.stage.addChild(frontMask, frontRim);
  } else {
    drawFallbackBowlFront(app, bowlLeft, bowlTop, bowlWidth, bowlHeight, cx);
  }

  if (toppingsAboveFrontRim) app.stage.addChild(toppingLayer);

  // Dish-top steam sits above the foreground rim,
  // but below editing-only transform gizmos.
  const tastingSteamLayerIndex = app.stage.children.length;

  // Match the cooking scene-graph contract: food is occluded by the near rim,
  // while the selected-only transform gizmo remains visible above the vessel.
  if (selectionGizmo) app.stage.addChild(selectionGizmo);
  for (const startMotion of pendingMotions) startMotion();

  // Keep all food and mask nodes under their original stage. Reparenting mask
  // sources and their sprites into a nested container can detach Pixi's mask
  // render relationships, making the entire dish appear empty.
  const sceneRoot = app.stage;
  sceneRoot.pivot.set(width / 2, height / 2);
  sceneRoot.position.set(width / 2, height / 2);
  // The vessel art is fit to the canvas width. Reserve a safe inset in the
  // presentation-only tasting scene so the reveal zoom cannot crop either rim.
  if (props.presentationMode === "tasting") sceneRoot.scale.set(0.82);
  host.dataset.presentationMode = props.presentationMode ?? "editing";
  host.dataset.tastingRevealActive = String(props.presentationMode === "tasting");
  if (props.presentationMode === "tasting" && !tastingStaticFallback) {
    const steamAnchors = tastingSteamAnchorsInCanvas(width, height, vessel);
    const steamSize = Math.min(250, liquidSurface.width * 0.5);
    host.dataset.tastingSteamAnchors = JSON.stringify(steamAnchors);
    host.dataset.tastingSteamSize = String(steamSize);
    const runId = props.tastingStage?.runId ?? 0;
    const completion = { complete: completedRunId === runId };
    const reveal = startTastingReveal(
      app,
      sceneRoot,
      steamAnchors,
      Boolean(props.tastingStage?.reducedMotion) || reducedCookingMotion(host),
      tastingSteamLayerIndex,
      {
        phase: completion.complete ? "result" : props.tastingStage?.phase ?? "reveal",
        elapsedMs: preservedTastingElapsedMs,
        steamSize,
        onProgress: (elapsedMs) => { host.dataset.tastingRevealProgressMs = String(elapsedMs); },
        ...(dishTextures.has(tastingSteamAssetUrl) ? { steamTexture: dishTextures.get(tastingSteamAssetUrl)! } : {}),
        onRevealComplete: () => {
          if (completion.complete) return;
          completion.complete = true;
          props.tastingStage?.onRevealComplete();
        },
      },
    );
    tastingRevealRef.current = {
      runId,
      get completed() { return completion.complete; },
      get elapsedMs() { return reveal.elapsedMs; },
      dispose: reveal.dispose,
    };
  } else if (props.presentationMode === "tasting") {
    host.dataset.tastingRevealActive = "false";
    delete host.dataset.tastingSteamAnchors;
    delete host.dataset.tastingSteamSize;
  } else {
    delete host.dataset.tastingSteamAnchors;
    delete host.dataset.tastingSteamSize;
  }

  // Give global pointer handlers the current render maps/callbacks after a recipe change.
  toppingsRef.current = toppingGraphics;
  toppingVisualsRef.current = toppingVisuals;
  originRef.current = origins;
  for (const slotId of toppingSnapshotsRef.current.keys()) {
    if (!props.recipe.slots[slotId]) {
      toppingSnapshotsRef.current.delete(slotId);
      cookingTransitionsRef.current.delete(slotId);
    }
  }
}

/** CFX007 commits the prepared asset before this display-only 0.7s crossfade begins. */
function startCookingTransitionAnimation(
  app: Application,
  host: HTMLDivElement,
  slotId: number,
  previousSprite: Sprite,
  transition: CookingTransition,
  transitions: Map<number, CookingTransition>,
  animations: Map<number, CookingTransitionAnimation>,
): void {
  const animate = (_ticker: Ticker) => {
    const progress = Math.min(1, (performance.now() - transition.startedAt) / 700);
    previousSprite.alpha = 1 - progress;
    if (progress >= 1) {
      app.ticker.remove(ticker);
      previousSprite.removeFromParent();
      previousSprite.destroy();
      animations.delete(slotId);
      if (transitions.get(slotId) === transition) transitions.delete(slotId);
      host.dataset.cookingTransitionActive = String(animations.size > 0);
    }
  };
  const ticker = (frame: Ticker) => animate(frame);
  animations.set(slotId, { ticker });
  host.dataset.cookingTransitionActive = "true";
  app.ticker.add(ticker);
}

function clearCookingTransitionAnimations(
  app: Application,
  host: HTMLDivElement,
  animations: Map<number, CookingTransitionAnimation>,
): void {
  for (const animation of animations.values()) app.ticker.remove(animation.ticker);
  animations.clear();
  host.dataset.cookingTransitionActive = "false";
}

/** CFX005 crossfades an authored visual change; recipe state is already committed. */
function startBrothTransitionAnimation(
  app: Application,
  host: HTMLDivElement,
  previousBroth: Sprite,
  transition: Extract<BrothTransition, { kind: "crossfade" }>,
  transitionRef: { current: BrothTransition | null },
  tickerRef: { current: ((ticker: Ticker) => void) | null },
): void {
  const ticker = () => {
    const progress = Math.min(1, (performance.now() - transition.startedAt) / 600);
    previousBroth.alpha = 1 - progress;
    if (progress >= 1) {
      app.ticker.remove(ticker);
      previousBroth.removeFromParent();
      previousBroth.destroy();
      if (transitionRef.current === transition) transitionRef.current = null;
      if (tickerRef.current === ticker) tickerRef.current = null;
      host.dataset.brothTransitionActive = "false";
    }
  };
  tickerRef.current = ticker;
  host.dataset.brothTransitionActive = "true";
  app.ticker.add(ticker);
}

/** CFX005 fills an unchanged broth sprite into its final surface; this is display-only. */
function startBrothFillAnimation(
  app: Application,
  host: HTMLDivElement,
  broth: Sprite,
  transition: Extract<BrothTransition, { kind: "fill" }>,
  transitionRef: { current: BrothTransition | null },
  tickerRef: { current: ((ticker: Ticker) => void) | null },
): void {
  const fittedScaleX = broth.scale.x;
  const fittedScaleY = broth.scale.y;
  const finalAlpha = broth.alpha;
  let elapsedMs = Math.max(0, performance.now() - transition.startedAt);
  const applyProgress = () => {
    const progress = Math.min(1, elapsedMs / 600);
    const eased = 1 - (1 - progress) ** 3;
    const scale = 0.86 + 0.14 * eased;
    // Preserve the independently fitted axes of the authored oblique liquid.
    broth.scale.set(fittedScaleX * scale, fittedScaleY * scale);
    broth.alpha = finalAlpha * (0.72 + 0.28 * eased);
    return progress;
  };
  applyProgress();
  const ticker = () => {
    // Use Pixi's frame delta, not wall-clock time: virtual clocks, tab suspension,
    // and render scheduling must not instantly complete this visual-only effect.
    elapsedMs = Math.min(600, elapsedMs + app.ticker.deltaMS);
    const progress = applyProgress();
    if (progress < 1) return;
    broth.scale.set(fittedScaleX, fittedScaleY);
    broth.alpha = finalAlpha;
    app.ticker.remove(ticker);
    if (transitionRef.current === transition) transitionRef.current = null;
    if (tickerRef.current === ticker) tickerRef.current = null;
    host.dataset.brothTransitionActive = "false";
  };
  tickerRef.current = ticker;
  host.dataset.brothTransitionActive = "true";
  app.ticker.add(ticker);
}

function clearBrothTransitionAnimation(
  app: Application,
  host: HTMLDivElement,
  tickerRef: { current: ((ticker: Ticker) => void) | null },
): void {
  if (tickerRef.current) app.ticker.remove(tickerRef.current);
  tickerRef.current = null;
  host.dataset.brothTransitionActive = "false";
}

/** Reads the existing React screen preference and the OS preference at the renderer boundary. */
function reducedCookingMotion(host: HTMLElement): boolean {
  return host.closest<HTMLElement>("[data-reduced-motion]")?.dataset.reducedMotion === "true"
    || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/** CFX001 affects only Pixi display objects; the recipe-space transform stays untouched. */
function startDragLift(app: Application, drag: DragState, host: HTMLElement): void {
  drag.liftElapsedMs = 0;
  // The static lift pose applies with reduced motion too; only the looping wobble is skipped.
  applyDragLift(drag, 0);
  if (reducedCookingMotion(host)) return;
  const animate = (ticker: Ticker) => {
    drag.liftElapsedMs = (drag.liftElapsedMs + ticker.deltaMS) % 120;
    applyDragLift(drag, drag.liftElapsedMs);
  };
  drag.liftTicker = animate;
  app.ticker.add(animate);
}

function applyDragLift(drag: DragState, elapsedMs: number): void {
  const parts = drag.liftParts;
  if (!parts) return;
  const pulse = 0.5 + 0.5 * Math.sin((elapsedMs / 120) * Math.PI * 2);
  parts.art.y = -parts.offsetY;
  parts.shadow.visible = true;
  parts.shadow.position.set(0, parts.offsetY * (0.72 + pulse * 0.08));
  parts.shadow.scale.set(1.08 + pulse * 0.06, 0.9 + pulse * 0.08);
  parts.shadow.alpha = 0.82 + pulse * 0.18;
}

function stopDragLift(app: Application, drag: DragState): void {
  if (drag.liftTicker) app.ticker.remove(drag.liftTicker);
  drag.liftTicker = null;
  const parts = drag.liftParts;
  if (!parts) return;
  parts.art.position.set(0, 0);
  parts.shadow.position.set(0, 0);
  parts.shadow.scale.set(1, 1);
  parts.shadow.alpha = 0.55;
  parts.shadow.visible = true;
  drag.liftParts = null;
}

/** CFX003 is presentation-only; the invalid drop never changes normalized recipe data. */
function startInvalidDropFeedback(
  app: Application,
  host: HTMLDivElement,
  feedbackBySlot: Map<number, InvalidDropFeedback>,
  slotId: number,
  topping: Container,
  marker: Graphics,
  origin: Point2,
  vesselId: string,
): void {
  stopInvalidDropFeedback(app, feedbackBySlot, slotId);
  marker.visible = true;
  marker.alpha = 1;
  let elapsedMs = 0;
  const reducedMotion = reducedCookingMotion(host);
  let feedback: InvalidDropFeedback;
  const animate = (ticker: Ticker) => {
    elapsedMs += ticker.deltaMS;
    const progress = Math.min(1, elapsedMs / 250);
    if (!reducedMotion) {
      const originX = projectCanvasPoint(origin, app.screen.width, app.screen.height, vesselId)[0];
      topping.x = originX + Math.sin(progress * Math.PI * 6) * (1 - progress) * Math.min(6, app.screen.width * 0.008);
    }
    marker.alpha = 1 - progress;
    if (progress >= 1) stopInvalidDropFeedback(app, feedbackBySlot, slotId);
  };
  feedback = { topping, marker, origin, vesselId, ticker: animate };
  feedbackBySlot.set(slotId, feedback);
  app.ticker.add(animate);
}

function stopInvalidDropFeedback(app: Application, feedbackBySlot: Map<number, InvalidDropFeedback>, slotId: number): void {
  const feedback = feedbackBySlot.get(slotId);
  if (!feedback) return;
  app.ticker.remove(feedback.ticker);
  feedback.topping.position.set(...projectCanvasPoint(feedback.origin, app.screen.width, app.screen.height, feedback.vesselId));
  feedback.marker.visible = false;
  feedback.marker.alpha = 1;
  feedbackBySlot.delete(slotId);
}

function clearInvalidDropFeedback(app: Application, feedbackBySlot: Map<number, InvalidDropFeedback>): void {
  for (const slotId of feedbackBySlot.keys()) stopInvalidDropFeedback(app, feedbackBySlot, slotId);
}

/** CFX002 bounces only the newly committed visual; it does not write recipe state. */
function startDropSettleAnimation(
  app: Application,
  host: HTMLDivElement,
  animationsBySlot: Map<number, DropSettleAnimation>,
  slotId: number,
  visual: Container,
): void {
  stopDropSettleAnimation(app, host, animationsBySlot, slotId);
  if (reducedCookingMotion(host)) return;
  let elapsedMs = 0;
  let animation: DropSettleAnimation;
  const animate = (ticker: Ticker) => {
    // Avoid a throttled/just-resumed ticker skipping this brief feedback in one frame.
    elapsedMs += Math.min(ticker.deltaMS, 34);
    const progress = Math.min(1, elapsedMs / 200);
    const scale = progress < 0.5
      ? 0.9 + 0.16 * (progress * 2)
      : 1.06 - 0.06 * ((progress - 0.5) * 2);
    visual.scale.set(scale, scale);
    if (progress >= 1) stopDropSettleAnimation(app, host, animationsBySlot, slotId);
  };
  animation = { visual, ticker: animate };
  animationsBySlot.set(slotId, animation);
  host.dataset.settleActive = "true";
  app.ticker.add(animate);
}

function stopDropSettleAnimation(
  app: Application,
  host: HTMLDivElement,
  animationsBySlot: Map<number, DropSettleAnimation>,
  slotId: number,
): void {
  const animation = animationsBySlot.get(slotId);
  if (!animation) return;
  app.ticker.remove(animation.ticker);
  animation.visual.scale.set(1, 1);
  animationsBySlot.delete(slotId);
  if (animationsBySlot.size === 0) host.dataset.settleActive = "false";
}

function clearDropSettleAnimations(
  app: Application,
  host: HTMLDivElement,
  animationsBySlot: Map<number, DropSettleAnimation>,
): void {
  for (const slotId of animationsBySlot.keys()) stopDropSettleAnimation(app, host, animationsBySlot, slotId);
}

async function loadDishTextures(recipe: PrototypeRecipe, includeTastingFx = false): Promise<ReadonlyMap<string, Texture>> {
  const urls = dishAssetUrls(recipe, includeTastingFx);
  const textures = new Map<string, Texture>();
  await Promise.all([...urls].map(async (url) => {
    try {
      textures.set(url, await loadDishTexture(url));
    } catch {
      // Missing art uses deterministic Pixi shapes so recipe editing remains available.
    }
  }));
  return textures;
}

function dishAssetUrls(recipe: PrototypeRecipe, includeTastingFx = false): Set<string> {
  const vessel = prototypeVesselForId(recipe.vesselId);
  const isTsukemenSet = vessel?.id === "vessel.tsukemen_set";
  const compositeAsset = vessel && !isTsukemenSet
    ? resolveNoodleSoupComposite(vessel.id, recipe.broth.visualAssetId, recipe.noodles.visualAssetId)
    : undefined;
  const urls = new Set<string>();
  if (isTsukemenSet) {
    urls.add(resolveBrothAsset(recipe.broth.visualAssetId).url);
    urls.add(resolveNoodleAsset(recipe.noodles.visualAssetId));
  } else if (compositeAsset) {
    urls.add(compositeAsset.url);
    if (compositeAsset.geometryMask) urls.add(compositeAsset.geometryMask.url);
  }
  const bowlAssetUrl = vessel ? resolveVesselLayerAsset(vessel.visualAssetId) : undefined;
  const underlayAssetUrl = vessel?.underlayAssetId ? resolveVesselLayerAsset(vessel.underlayAssetId) : undefined;
  const bowlFrontAssetUrl = vessel?.frontOcclusionMaskAssetId ? resolveVesselLayerAsset(vessel.frontOcclusionMaskAssetId) : undefined;
  if (bowlAssetUrl) urls.add(bowlAssetUrl);
  if (underlayAssetUrl) urls.add(underlayAssetUrl);
  if (bowlFrontAssetUrl) urls.add(bowlFrontAssetUrl);
  for (const slot of recipe.slots) {
    if (!slot) continue;
    const url = resolveToppingAsset(slot);
    if (url) urls.add(url);
  }
  if (includeTastingFx) urls.add(tastingSteamAssetUrl);
  return urls;
}

function dishTextureRevision(recipe: PrototypeRecipe, includeTastingFx = false): string {
  return JSON.stringify([...dishAssetUrls(recipe, includeTastingFx)].sort());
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

function reportTastingStageFailure(
  host: HTMLElement,
  props: PlatingCanvasProps,
  textures?: ReadonlyMap<string, Texture>,
): boolean {
  if (props.presentationMode !== "tasting") {
    delete host.dataset.tastingStaticFallback;
    delete host.dataset.tastingFailureRun;
    return false;
  }
  const steamLoaded = textures?.has(tastingSteamAssetUrl) ?? host.dataset.tastingSteamLoaded === "true";
  host.dataset.tastingSteamLoaded = String(steamLoaded);
  const failed = Boolean(host.dataset.textureError) || !steamLoaded;
  host.dataset.tastingStaticFallback = String(failed);
  if (failed) {
    const runId = String(props.tastingStage?.runId ?? 0);
    if (host.dataset.tastingFailureRun !== runId) {
      host.dataset.tastingFailureRun = runId;
      props.tastingStage?.onStageFailed?.();
    }
  }
  return failed;
}

function recordDiscardedTextureLoad(host: HTMLElement): void {
  host.dataset.staleTextureLoadsDiscarded = String(Number(host.dataset.staleTextureLoadsDiscarded ?? 0) + 1);
}

function drawFallbackBowlBack(app: Application, centerX: number, centerY: number, width: number, height: number): void {
  const art = new Graphics()
    .ellipse(centerX, centerY, width * 0.5, height * 0.37).fill({ color: 0x23477d })
    .ellipse(centerX, centerY - height * 0.018, width * 0.468, height * 0.32).fill({ color: 0xf3ead4 })
    .ellipse(centerX, centerY - height * 0.055, width * 0.414, height * 0.255)
    .stroke({ color: 0x173b70, width: Math.max(2, height * 0.012) });
  app.stage.addChild(art);
}

function drawFallbackBroth(app: Application, centerX: number, centerY: number, width: number, height: number, visualAssetId: string): void {
  const color = brothBaseColor(visualAssetId);
  const soup = new Graphics()
    .ellipse(centerX, centerY, width * 0.5, height * 0.5).fill({ color })
    .ellipse(centerX - width * 0.08, centerY - height * 0.12, width * 0.29, height * 0.12)
    .fill({ color: 0xfff4d1, alpha: 0.12 });
  app.stage.addChild(soup);
}

function brothBaseColor(visualAssetId: string): number {
  const colors: Readonly<Record<string, number>> = {
    BRO001: 0xd9a84e, BRO002: 0xf0dfb7, BRO003: 0xe8d8ac, BRO004: 0xd8bd78,
    BRO005: 0xc89448, BRO006: 0xb7783f, BRO007: 0xdcc987, BRO008: 0x99613a,
  };
  return colors[visualAssetId] ?? colors.BRO001!;
}

/** A transparent liquid body under the flavor texture prevents glossy broth art reading as a solid puck. */
function createBrothSurfaceBase(
  surface: { centerX: number; centerY: number; width: number; height: number },
  visualAssetId: string,
  configuredOpacity = 0.42,
): Graphics {
  const { centerX, centerY, width, height } = surface;
  const color = brothBaseColor(visualAssetId);
  return new Graphics()
    .ellipse(centerX, centerY + height * 0.035, width * 0.47, height * 0.43)
    .fill({ color: 0x563719, alpha: 0.12 })
    .ellipse(centerX, centerY, width * 0.49, height * 0.47)
    .fill({ color, alpha: configuredOpacity })
    .ellipse(centerX - width * 0.06, centerY - height * 0.09, width * 0.31, height * 0.17)
    .fill({ color: 0xfff4d1, alpha: 0.08 });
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
function projectCanvasPoint(point: Point2, width: number, height: number, vesselId = prototypeVessel.id): [number, number] {
  const vessel = prototypeVesselForId(vesselId);
  return vessel ? projectBowlPoint(point, width, height, vessel) : [width / 2, height / 2];
}
