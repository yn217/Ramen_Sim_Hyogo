import { describe, expect, it } from "vitest";
import { createNewGame } from "../../src/systems/shell/title-menu.js";
import { CatalogProcurementService } from "../../src/systems/trade/procurement-service.js";
import { loadVendorOffers } from "../../src/systems/trade/vendor-catalog.js";

const valid = () => [{
  id: "harbor-onion",
  vendorId: "harbor-market",
  ingredientId: "ingredient.onion",
  unitPrice: 3,
  stock: 12,
  requiresUnlock: true,
  reasonKey: "trade.offer.locked",
}];

describe("loadVendorOffers", () => {
  it("validates references and returns a detached GameState-compatible offer map", () => {
    const source = valid();
    const loaded = loadVendorOffers(source, new Set(["ingredient.onion"]));
    expect(loaded).toEqual({
      "harbor-onion": {
        id: "harbor-onion",
        vendorId: "harbor-market",
        ingredientId: "ingredient.onion",
        unitPrice: 3,
        stock: 12,
        requiresUnlock: true,
        reasonKey: "trade.offer.locked",
      },
    });
    expect(loaded["harbor-onion"]).not.toBe(source[0]);
  });

  it("connects validated offers to vendor listing, quote and an atomic purchase", () => {
    const offers = loadVendorOffers(valid(), new Set(["ingredient.onion"]));
    const initial = createNewGame({ ingredients: {}, techniques: {}, offers }, 10);
    const state = {
      ...initial,
      storyProgress: { completedEventIds: [], unlockedIngredientIds: ["ingredient.onion"], unlockedTechniqueIds: [], flags: [], occurrenceHistory: [] },
    };
    const service = new CatalogProcurementService();

    expect(service.offers("harbor-market", state)).toMatchObject([{ offerId: "harbor-onion", stock: 12 }]);
    expect(service.quote("harbor-onion", 2, state)).toMatchObject({ totalCost: 6, available: true });
    const result = service.purchase(state, { transactionId: "vendor-load-buy", offerId: "harbor-onion", quantity: 2 });
    expect(result.result).toMatchObject({ ok: true, receipt: { cost: 6 } });
    expect(result.state.inventory).toMatchObject({ money: 4, quantities: { "ingredient.onion": 2 } });
    expect(result.state.shopStocks?.["harbor-onion"]).toBe(10);
  });

  it.each([
    null,
    {},
    [{ id: "x", vendorId: "v", ingredientId: "missing", unitPrice: 1 }],
    [{ id: "__proto__", vendorId: "v", ingredientId: "ingredient.onion", unitPrice: 1 }],
    [{ id: "x", vendorId: "v", ingredientId: "__proto__", unitPrice: 1 }],
    [{ id: " x ", vendorId: "v", ingredientId: "ingredient.onion", unitPrice: 1 }],
    [{ id: "x", vendorId: " harbor-market ", ingredientId: "ingredient.onion", unitPrice: 1 }],
    [{ id: "x", vendorId: "v", ingredientId: "ingredient.onion", unitPrice: -1 }],
    [{ id: "x", vendorId: "v", ingredientId: "ingredient.onion", unitPrice: 1.5 }],
    [{ id: "x", vendorId: "v", ingredientId: "ingredient.onion", unitPrice: 1, stock: -1 }],
    [{ id: "x", vendorId: "v", ingredientId: "ingredient.onion", unitPrice: 1, stock: Number.MAX_SAFE_INTEGER + 1 }],
    [
      { id: "x", vendorId: "v", ingredientId: "ingredient.onion", unitPrice: 1 },
      { id: "x", vendorId: "v", ingredientId: "ingredient.onion", unitPrice: 1 },
    ],
  ])("rejects malformed or ambiguous vendor data %#", (source) => {
    expect(() => loadVendorOffers(source, new Set(["ingredient.onion"]))).toThrow();
  });
});
