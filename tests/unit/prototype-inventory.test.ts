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
  it.each([-1, Number.NaN, Number.POSITIVE_INFINITY])("rejects invalid initial inventory quantity %s", (quantity) => {
    expect(() => createPrototypeInventory({ stock: quantity })).toThrow("invalid_inventory_quantity");
  });
  it("does not treat a non-finite owned quantity as sufficient for tasting", () => {
    const state = createPrototypeInventory({ stock: 500, noodle: 120, salt: 5 });
    state.quantitiesGrams.stock = Number.NaN;

    expect(() => previewPrototypeTasting(state, recipe())).toThrow("invalid_inventory_quantity");
    expect(() => confirmPrototypeTasting(state, "invalid-stock", recipe())).toThrow("invalid_inventory_quantity");
    expect(state.appliedTransactions).toEqual({});
  });
  it("replays idempotently and rejects a conflicting payload", () => {
    const state = createPrototypeInventory({ stock: 500, noodle: 120, salt: 5 });
    const r = recipe(); const next = confirmPrototypeTasting(state, "tx", r);
    expect(confirmPrototypeTasting(next, "tx", r)).toBe(next);
    expect(() => confirmPrototypeTasting(next, "tx", recipe({ id: "other" }))).toThrow("transaction_mismatch");
  });
  it.each(["", " ", "\t\n"])("rejects a blank tasting transaction ID (%j) without changing inventory", (transactionId) => {
    const state = createPrototypeInventory({ stock: 500, noodle: 120, salt: 5 });

    expect(() => confirmPrototypeTasting(state, transactionId, recipe())).toThrow("transaction_id_required");
    expect(state.quantitiesGrams).toEqual({ stock: 500, noodle: 120, salt: 5 });
    expect(state.appliedTransactions).toEqual({});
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

  it("reads and consumes mass inventory keys that match inherited object properties", () => {
    for (const ingredientId of ["toString", "constructor", "__proto__"]) {
      const withReservedIngredient = recipe({
        slots: [{ slotId: 0, ingredientId, quantityGrams: 10, portion: 1, techniqueId: null, variantState: "raw", visualAssetId: null,
          placement: { x: 0.5, y: 0.5, rotationDeg: 0, scale: 1, locked: false } }, ...Array(11).fill(null)],
      });
      const stocked = createPrototypeInventory({ stock: 500, noodle: 120, salt: 5, [ingredientId]: 10 });
      const empty = createPrototypeInventory({ stock: 500, noodle: 120, salt: 5 });

      expect(previewPrototypeTasting(stocked, withReservedIngredient).requirements[ingredientId]).toBe(10);
      expect(previewPrototypeTasting(stocked, withReservedIngredient).sufficient).toBe(true);
      expect(previewPrototypeTasting(empty, withReservedIngredient).sufficient).toBe(false);
      const consumed = confirmPrototypeTasting(stocked, `reserved-${ingredientId}`, withReservedIngredient);
      expect(Object.hasOwn(consumed.quantitiesGrams, ingredientId)).toBe(true);
      expect(consumed.quantitiesGrams[ingredientId]).toBe(0);
      expect(stocked.quantitiesGrams[ingredientId]).toBe(10);
    }
  });
});
