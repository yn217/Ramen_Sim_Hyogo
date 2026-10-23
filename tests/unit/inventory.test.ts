import { buyIngredients, consumeRecipe, createInventory } from "../../src/systems/ingredients/inventory.js";
import { addTopping, emptyRecipe } from "../../src/systems/cooking/domain.js";

it("applies a purchase once", () => {
  const offer = { id: "onion-offer", ingredientId: "onion", unitPrice: 2 };
  const purchased = buyIngredients(createInventory(10), "buy-1", offer, 2);
  expect(purchased.money).toBe(6);
  expect(purchased.quantities.onion).toBe(2);
  expect(buyIngredients(purchased, "buy-1", offer, 2)).toBe(purchased);
});

it("consumes a recipe atomically and cannot consume twice", () => {
  const recipe = addTopping(emptyRecipe(), 0, "onion");
  const state = { ...createInventory(), quantities: { onion: 1 } };
  const consumed = consumeRecipe(state, "taste-1", recipe);
  expect(consumed.quantities.onion).toBe(0);
  expect(consumeRecipe(consumed, "taste-1", recipe)).toBe(consumed);
  expect(() => consumeRecipe(consumed, "taste-2", recipe)).toThrow("insufficient_inventory:onion");
});

it("treats inherited object property names as ordinary transaction IDs", () => {
  const offer = { id: "onion-offer", ingredientId: "onion", unitPrice: 2 };
  const purchased = buyIngredients(createInventory(10), "toString", offer, 2);
  expect(purchased.money).toBe(6);
  expect(purchased.appliedTransactions.toString).toMatchObject({ kind: "purchase", quantity: 2 });
  expect(buyIngredients(purchased, "toString", offer, 2)).toBe(purchased);

  const recipe = addTopping(emptyRecipe(), 0, "onion");
  const stock = { ...createInventory(), quantities: { onion: 1 } };
  const consumed = consumeRecipe(stock, "constructor", recipe);
  expect(consumed.quantities.onion).toBe(0);
  expect(consumeRecipe(consumed, "constructor", recipe)).toBe(consumed);
});

it("rejects padded transaction IDs before purchase or tasting can create invalid persisted keys", () => {
  const offer = { id: "onion-offer", ingredientId: "onion", unitPrice: 2 };
  const inventory = createInventory(10);
  expect(() => buyIngredients(inventory, " padded-buy ", offer, 1)).toThrow("invalid_transaction_id");

  const recipe = addTopping(emptyRecipe(), 0, "onion");
  expect(() => consumeRecipe({ ...inventory, quantities: { onion: 1 } }, " padded-taste ", recipe)).toThrow("invalid_transaction_id");
});
