import {
  buildPlatingRenderPlan,
  type PlatingLayerGroup,
  type PlatingRenderItem,
  type PlatingRenderPlanInput,
} from "../../systems/plating/render/layer-plan.js";
import {
  projectPlatingRenderPlan,
  type PlatingDrawCommand,
  type PlatingTransform,
  type ProjectedSpriteBounds,
} from "../../systems/plating/render/projection.js";
import type { NormalizedSpriteFootprint } from "../../systems/plating/geometry/normalized-mask.js";
import type { Insets, LogicalPoint, LogicalRect, ViewportLayout, WindowSize } from "../../ui/layout/game-viewport.js";

/**
 * RENDER01 draw-command builder.
 *
 * Pure function: ViewModel in, engine-neutral draw commands out. It never loads images,
 * never touches a canvas, and never mutates domain state. Commands reference asset IDs only.
 *
 * Layer order is the contract from ADR-001: vessel -> soup -> noodles -> toppings -> garnish
 * -> vessel front -> FX -> transform gizmo. The order itself comes from the existing
 * `buildPlatingRenderPlan`; this module only checks that it is respected.
 *
 * Coordinates: `position`, `bounds` and `size` are in LOGICAL px (the fixed 1920x1080 canvas).
 * Ingredient placements are normalized to the vessel rectangle (`vesselRect`), so the logical
 * position is derived from it. Window px come from GameViewport via `toWindowCommands`.
 */

/** The only layers that may receive pointer input. Everything else is decorative. */
export type InteractiveLayer = "ingredient" | "transform_gizmo";
/** Layers that may never take pointer input; they pass pointer events through to what is behind. */
export type DecorativeLayer = Exclude<PlatingLayerGroup, InteractiveLayer>;

export const RENDER_LAYER_ORDER: readonly PlatingLayerGroup[] = [
  "bowl_back_interior",
  "soup_surface",
  "noodles",
  "ingredient",
  "sauce_oil_garnish",
  "bowl_front_rim",
  "steam_dish_top_effect",
  "transform_gizmo",
];

const LAYER_Z: ReadonlyMap<PlatingLayerGroup, number> = new Map(RENDER_LAYER_ORDER.map((layer, index) => [layer, index]));

export function isInteractiveLayer(layer: PlatingLayerGroup): layer is InteractiveLayer {
  return layer === "ingredient" || layer === "transform_gizmo";
}

export interface RenderSize {
  readonly width: number;
  readonly height: number;
}

/** Sprite anchor as a 0..1 fraction of its size. */
export interface RenderAnchor {
  readonly x: number;
  readonly y: number;
}

interface DrawCommandCore {
  /** "placeholder" = the asset is not loaded yet; draw a neutral rectangle (no text, no baked label). */
  readonly kind: "sprite" | "placeholder";
  /** Asset-manifest ID only. File paths are never part of a command. */
  readonly assetId: string;
  readonly zIndex: number;
  /** Stable order within the whole plan. */
  readonly order: number;
  readonly slotId?: number;
  /** Anchor point in logical px. */
  readonly position: LogicalPoint;
  readonly anchor: RenderAnchor;
  readonly size: RenderSize;
  readonly rotationDeg: number;
  readonly bounds?: LogicalRect;
  readonly selected: boolean;
  readonly draggable: boolean;
}

export interface InteractiveDrawCommand extends DrawCommandCore {
  readonly layer: InteractiveLayer;
  readonly pointer: "interactive";
}

/** Transparent or decorative layers. Typed so that they can never be interactive. */
export interface PassThroughDrawCommand extends DrawCommandCore {
  readonly layer: DecorativeLayer;
  readonly pointer: "pass-through";
}

export type DrawCommand = InteractiveDrawCommand | PassThroughDrawCommand;

export interface PlatingViewIngredient {
  readonly assetId: string;
  readonly slotId: number;
  readonly instanceId?: string;
}

/** Scene input without placement y values; `y` is taken from `placements` so the two cannot disagree. */
export interface PlatingViewInput {
  readonly bowlBackInterior: PlatingRenderItem;
  readonly soupSurface?: PlatingRenderItem | null;
  readonly noodles?: PlatingRenderItem | null;
  readonly ingredients: readonly PlatingViewIngredient[];
  readonly saucesOilsSmallGarnish?: readonly PlatingRenderItem[];
  readonly bowlFrontRim?: PlatingRenderItem | null;
  readonly steamDishTopEffects?: readonly PlatingRenderItem[];
  readonly selectedGizmos?: readonly PlatingRenderItem[];
}

/**
 * Immutable, derived ViewModel. The adapter reads it and never writes it.
 * `generation` identifies the scene instance that produced it (see RenderGeneration).
 */
export interface RenderViewModel extends PlatingViewInput {
  readonly generation: number;
  /** Logical rectangle of the dish canvas (the vessel's editable area). */
  readonly vesselRect: LogicalRect;
  readonly placements: Readonly<Record<number, PlatingTransform>>;
  readonly footprints: Readonly<Record<string, NormalizedSpriteFootprint>>;
  readonly selectedSlotId: number | null;
}

/** Subset of GameViewport used here. GameViewport satisfies it structurally. */
export interface ViewportPort {
  layout(window: WindowSize, safeAreaInsets?: Insets): ViewportLayout;
  logicalToWindow(point: LogicalPoint, layout: ViewportLayout): LogicalPoint;
  windowToLogical(point: LogicalPoint, layout: ViewportLayout): LogicalPoint;
}

export function buildDrawCommands(viewModel: RenderViewModel, loadedAssetIds: ReadonlySet<string>): DrawCommand[] {
  assertRect(viewModel.vesselRect);

  const ingredients = viewModel.ingredients.map((item) => {
    const placement = viewModel.placements[item.slotId];
    if (!placement) throw new Error(`missing_render_placement:${item.slotId}`);
    return { ...item, y: placement.y };
  });

  const input: PlatingRenderPlanInput = {
    bowlBackInterior: viewModel.bowlBackInterior,
    soupSurface: viewModel.soupSurface ?? null,
    noodles: viewModel.noodles ?? null,
    ingredients,
    saucesOilsSmallGarnish: viewModel.saucesOilsSmallGarnish ?? [],
    bowlFrontRim: viewModel.bowlFrontRim ?? null,
    steamDishTopEffects: viewModel.steamDishTopEffects ?? [],
    selectedSlotId: viewModel.selectedSlotId,
    ...(viewModel.selectedGizmos !== undefined ? { selectedGizmos: viewModel.selectedGizmos } : {}),
  };

  const plan = buildPlatingRenderPlan(input);
  const projected = projectPlatingRenderPlan(plan, viewModel.placements, viewModel.footprints, viewModel.selectedSlotId);

  let previousZ = -1;
  return projected.map((command): DrawCommand => {
    const zIndex = LAYER_Z.get(command.layerGroup);
    if (zIndex === undefined || zIndex < previousZ) throw new Error("render_layer_order_violation");
    previousZ = zIndex;

    const geometry = geometryFor(command, viewModel);
    const core: DrawCommandCore = {
      kind: loadedAssetIds.has(command.assetId) ? "sprite" : "placeholder",
      assetId: command.assetId,
      zIndex,
      order: command.order,
      ...(command.slotId !== undefined ? { slotId: command.slotId } : {}),
      position: geometry.position,
      anchor: geometry.anchor,
      size: geometry.size,
      rotationDeg: geometry.rotationDeg,
      ...(geometry.bounds !== undefined ? { bounds: geometry.bounds } : {}),
      selected: command.selected,
      draggable: command.draggable,
    };

    const layer = command.layerGroup;
    if (command.pointerTarget) {
      if (!isInteractiveLayer(layer)) throw new Error("pointer_target_on_decorative_layer");
      return { ...core, layer, pointer: "interactive" };
    }
    if (isInteractiveLayer(layer)) throw new Error("interactive_layer_without_pointer_target");
    return { ...core, layer, pointer: "pass-through" };
  });
}

/** Only the commands that may receive pointer input. Overlays never appear here. */
export function interactiveCommands(commands: readonly DrawCommand[]): InteractiveDrawCommand[] {
  return commands.filter((command): command is InteractiveDrawCommand => command.pointer === "interactive");
}

export interface WindowDrawCommand {
  readonly command: DrawCommand;
  readonly windowPosition: LogicalPoint;
  readonly windowSize: RenderSize;
}

/** Maps logical commands to window px through the same GameViewport layout used for input. */
export function toWindowCommands(
  commands: readonly DrawCommand[],
  viewport: Pick<ViewportPort, "logicalToWindow">,
  layout: ViewportLayout,
): WindowDrawCommand[] {
  return commands.map((command) => ({
    command,
    windowPosition: viewport.logicalToWindow(command.position, layout),
    windowSize: { width: command.size.width * layout.scale, height: command.size.height * layout.scale },
  }));
}

interface Geometry {
  readonly position: LogicalPoint;
  readonly anchor: RenderAnchor;
  readonly size: RenderSize;
  readonly rotationDeg: number;
  readonly bounds?: LogicalRect;
}

function geometryFor(command: PlatingDrawCommand, viewModel: RenderViewModel): Geometry {
  const rect = viewModel.vesselRect;
  const toLogical = (point: { x: number; y: number }): LogicalPoint => ({
    x: rect.x + point.x * rect.width,
    y: rect.y + point.y * rect.height,
  });

  if (command.transform && command.bounds) {
    const footprint = requireFootprint(viewModel, command.assetId);
    const transform = command.transform;
    return {
      position: toLogical(transform),
      anchor: anchorOf(footprint),
      size: {
        width: footprint.width * transform.scale * rect.width,
        height: footprint.height * transform.scale * rect.height,
      },
      rotationDeg: transform.rotationDeg,
      bounds: toLogicalRect(command.bounds, rect),
    };
  }

  if (command.layerGroup === "transform_gizmo") {
    const slotId = command.slotId;
    const placement = slotId === undefined ? undefined : viewModel.placements[slotId];
    if (!placement) throw new Error("missing_gizmo_placement");
    const footprint = requireFootprint(viewModel, command.assetId);
    return {
      position: toLogical(placement),
      anchor: anchorOf(footprint),
      size: {
        width: footprint.width * placement.scale * rect.width,
        height: footprint.height * placement.scale * rect.height,
      },
      rotationDeg: placement.rotationDeg,
    };
  }

  // Full-canvas layers (vessel, soup, noodles, garnish, rim, FX) cover the vessel rectangle.
  return {
    position: { x: rect.x, y: rect.y },
    anchor: { x: 0, y: 0 },
    size: { width: rect.width, height: rect.height },
    rotationDeg: 0,
  };
}

function requireFootprint(viewModel: RenderViewModel, assetId: string): NormalizedSpriteFootprint {
  const footprint = viewModel.footprints[assetId];
  if (!footprint) throw new Error(`missing_render_footprint:${assetId}`);
  return footprint;
}

function anchorOf(footprint: NormalizedSpriteFootprint): RenderAnchor {
  return { x: footprint.anchorX ?? 0.5, y: footprint.anchorY ?? 0.5 };
}

function toLogicalRect(bounds: ProjectedSpriteBounds, rect: LogicalRect): LogicalRect {
  return {
    x: rect.x + bounds.left * rect.width,
    y: rect.y + bounds.top * rect.height,
    width: (bounds.right - bounds.left) * rect.width,
    height: (bounds.bottom - bounds.top) * rect.height,
  };
}

function assertRect(rect: LogicalRect): void {
  if (![rect.x, rect.y, rect.width, rect.height].every(Number.isFinite) || rect.width <= 0 || rect.height <= 0) {
    throw new RangeError("invalid_render_vessel_rect");
  }
}
