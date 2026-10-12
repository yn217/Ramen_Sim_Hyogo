import { describe, expect, it } from "vitest";
import {
  buildDrawCommands,
  interactiveCommands,
  RENDER_LAYER_ORDER,
  toWindowCommands,
  type RenderViewModel,
} from "../../src/core/render/draw-commands.js";
import { GameViewport } from "../../src/ui/layout/game-viewport.js";
import type { NormalizedSpriteFootprint } from "../../src/systems/plating/geometry/normalized-mask.js";

const footprint: NormalizedSpriteFootprint = {
  mask: { width: 2, height: 2, rows: ["11", "11"] },
  width: 0.2,
  height: 0.2,
  anchorX: 0.5,
  anchorY: 0.5,
};

function transform(x: number, y: number) {
  return { x, y, rotationDeg: 0, scale: 1, locked: false };
}

function viewModel(overrides: Partial<RenderViewModel> = {}): RenderViewModel {
  return {
    generation: 1,
    vesselRect: { x: 100, y: 50, width: 800, height: 600 },
    bowlBackInterior: { assetId: "BWL001" },
    soupSurface: { assetId: "BRO001" },
    noodles: { assetId: "NOD001" },
    ingredients: [
      { assetId: "TOP002", slotId: 1 },
      { assetId: "TOP001", slotId: 0 },
    ],
    saucesOilsSmallGarnish: [{ assetId: "SAU001" }],
    bowlFrontRim: { assetId: "BWL002" },
    steamDishTopEffects: [{ assetId: "CFX001" }],
    placements: { 0: transform(0.5, 0.5), 1: transform(0.25, 0.75) },
    footprints: { TOP001: footprint, TOP002: footprint },
    selectedSlotId: null,
    ...overrides,
  };
}

const allLoaded = new Set(["BWL001", "BRO001", "NOD001", "TOP001", "TOP002", "SAU001", "BWL002", "CFX001"]);

describe("RENDER01 draw-command builder", () => {
  it("keeps the vessel -> soup -> noodles -> toppings -> garnish -> front -> FX order", () => {
    const commands = buildDrawCommands(viewModel(), allLoaded);
    const layers = commands.map((command) => command.layer);
    expect(layers).toEqual([
      "bowl_back_interior",
      "soup_surface",
      "noodles",
      "ingredient",
      "ingredient",
      "sauce_oil_garnish",
      "bowl_front_rim",
      "steam_dish_top_effect",
    ]);
    const zs = commands.map((command) => command.zIndex);
    expect([...zs].sort((a, b) => a - b)).toEqual(zs);
    expect(RENDER_LAYER_ORDER.indexOf("ingredient")).toBeLessThan(RENDER_LAYER_ORDER.indexOf("bowl_front_rim"));
  });

  it("orders ingredients by ascending placement y and derives y from placements", () => {
    const vm = viewModel({
      placements: { 0: transform(0.5, 0.9), 1: transform(0.5, 0.2) },
    });
    const ingredients = buildDrawCommands(vm, allLoaded).filter((command) => command.layer === "ingredient");
    expect(ingredients.map((command) => command.slotId)).toEqual([1, 0]);
  });

  it("maps normalized placement onto the logical vessel rectangle", () => {
    const commands = buildDrawCommands(viewModel(), allLoaded);
    const slot0 = commands.find((command) => command.slotId === 0);
    expect(slot0?.position).toEqual({ x: 100 + 0.5 * 800, y: 50 + 0.5 * 600 });
    expect(slot0?.size.width).toBeCloseTo(0.2 * 800);
    expect(slot0?.size.height).toBeCloseTo(0.2 * 600);
    expect(slot0?.anchor).toEqual({ x: 0.5, y: 0.5 });
  });

  it("makes only ingredient and gizmo layers interactive; overlays are always pass-through", () => {
    const vm = viewModel({ selectedSlotId: 0, selectedGizmos: [{ assetId: "GIZ001" }] });
    const commands = buildDrawCommands({ ...vm, footprints: { ...vm.footprints, GIZ001: footprint } }, allLoaded);

    const interactive = interactiveCommands(commands);
    expect(interactive.map((command) => command.layer)).toEqual(["ingredient", "ingredient", "transform_gizmo"]);

    for (const command of commands) {
      if (command.layer === "ingredient" || command.layer === "transform_gizmo") continue;
      expect(command.pointer).toBe("pass-through");
    }
    const fx = commands.find((command) => command.layer === "steam_dish_top_effect");
    expect(fx?.pointer).toBe("pass-through");
  });

  it("marks the selected ingredient and gizmo as selected", () => {
    const vm = viewModel({ selectedSlotId: 1, selectedGizmos: [{ assetId: "GIZ001" }] });
    const commands = buildDrawCommands({ ...vm, footprints: { ...vm.footprints, GIZ001: footprint } }, allLoaded);
    expect(commands.find((command) => command.slotId === 1 && command.layer === "ingredient")?.selected).toBe(true);
    expect(commands.find((command) => command.slotId === 0)?.selected).toBe(false);
    expect(commands.find((command) => command.layer === "transform_gizmo")?.selected).toBe(true);
  });

  it("uses placeholder kind for unloaded assets and sprite kind after load, referencing IDs only", () => {
    const vm = viewModel();
    const none = buildDrawCommands(vm, new Set());
    expect(none.every((command) => command.kind === "placeholder")).toBe(true);
    expect(none.map((command) => command.assetId)).toContain("TOP001");

    const some = buildDrawCommands(vm, new Set(["BWL001"]));
    expect(some.find((command) => command.assetId === "BWL001")?.kind).toBe("sprite");
    expect(some.find((command) => command.assetId === "TOP001")?.kind).toBe("placeholder");
  });

  it("throws when an ingredient has no placement", () => {
    expect(() => buildDrawCommands(viewModel({ placements: { 0: transform(0.5, 0.5) } }), allLoaded)).toThrow(
      "missing_render_placement:1",
    );
  });

  it("rejects an invalid vessel rectangle", () => {
    expect(() => buildDrawCommands(viewModel({ vesselRect: { x: 0, y: 0, width: 0, height: 10 } }), allLoaded)).toThrow(
      "invalid_render_vessel_rect",
    );
  });

  it("does not mutate a frozen ViewModel", () => {
    const vm = viewModel();
    const frozen = Object.freeze({ ...vm, ingredients: Object.freeze([...vm.ingredients]) }) as RenderViewModel;
    expect(() => buildDrawCommands(frozen, allLoaded)).not.toThrow();
  });

  it("maps logical commands to window px using the same GameViewport layout", () => {
    const viewport = new GameViewport();
    const layout = viewport.layout({ width: 1280, height: 720 });
    const commands = buildDrawCommands(viewModel(), allLoaded);
    const windowed = toWindowCommands(commands, viewport, layout);
    const slot0 = windowed.find((entry) => entry.command.slotId === 0);
    expect(slot0?.windowPosition.x).toBeCloseTo(layout.contentRect.left + (100 + 400) * layout.scale);
    expect(slot0?.windowPosition.y).toBeCloseTo(layout.contentRect.top + (50 + 300) * layout.scale);
    expect(slot0?.windowSize.width).toBeCloseTo(0.2 * 800 * layout.scale);
  });
});
