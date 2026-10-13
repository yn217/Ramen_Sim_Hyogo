import { describe, expect, it } from "vitest";
import { confirmPrototypeTasting, createPrototypeInventory, previewPrototypeTasting } from "../../src/systems/ingredients/prototype-inventory.js";
import type { PrototypeRecipe } from "../../src/systems/cooking/prototype/index.js";

const recipe = (overrides: Partial<PrototypeRecipe> = {}): PrototypeRecipe => ({ id: "r", style: "ramen", broth: { sourceItems: [{ ingredientId: "stock", quantityGrams: 500, techniqueId: "" }], volumeMl: 500, visualAssetId: "" }, noodles: { ingredientId: "noodle", quantityGrams: 120, visualAssetId: "" }, seasonings: [{ ingredientId: "salt", quantityGrams: 5, techniqueId: "" }], slots: Array(12).fill(null), vesselId: "bowl", ...overrides });

describe("prototype mass inventory", () => {
  it("previews without mutating and consumes grams atomically", () => {
    const state = createPrototypeInventory({ stock: 500, noodle: 120, salt: 5 });
    const r = recipe();
    expect(previewPrototypeTasting(state, r).sufficient).toBe(true);
    expect(state.quantitiesGrams).toEqual({ stock: 500, noodle: 120, salt: 5 });
    const next = confirmPrototypeTasting(state, "tx", r);
    expect(next.quantitiesGrams).toEqual({ stock: 0, noodle: 0, salt: 0 });
  });
  it("replays idempotently and rejects a conflicting payload", () => {
    const state = createPrototypeInventory({ stock: 500, noodle: 120, salt: 5 });
    const r = recipe(); const next = confirmPrototypeTasting(state, "tx", r);
    expect(confirmPrototypeTasting(next, "tx", r)).toBe(next);
    expect(() => confirmPrototypeTasting(next, "tx", recipe({ id: "other" }))).toThrow("transaction_mismatch");
  });
  it("leaves the original state unchanged when grams are insufficient", () => {
    const state = createPrototypeInventory({ stock: 499, noodle: 120, salt: 5 });
    expect(() => confirmPrototypeTasting(state, "tx", recipe())).toThrow("insufficient_inventory:stock");
    expect(state.quantitiesGrams.stock).toBe(499);
    expect(state.appliedTransactions).toEqual({});
  });

  it("records a tasting whose transaction ID matches an inherited object property", () => {
    const state = createPrototypeInventory({ stock: 500, noodle: 120, salt: 5 });
    const next = confirmPrototypeTasting(state, "toString", recipe());
    expect(Object.hasOwn(next.appliedTransactions, "toString")).toBe(true);
    expect(confirmPrototypeTasting(next, "toString", recipe())).toBe(next);
  });
});
