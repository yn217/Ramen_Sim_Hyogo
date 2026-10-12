import { expect, it } from "vitest";
import { dispatch } from "../../src/core/state/commands.js";
import { createNewGame } from "../../src/systems/shell/title-menu.js";

it("rejects conflicting reuse of a transaction and suppresses replayed domain events", () => {
  const initial = createNewGame({ ingredients: {}, techniques: {}, offers: { onion: { id: "onion", ingredientId: "ingredient.onion", unitPrice: 2 } } }, 10);
  const command = { type: "BUY_INGREDIENTS" as const, transactionId: "purchase", offerId: "onion", quantity: 1 };
  const first = dispatch(initial, command);
  const replay = dispatch(first.state, command);
  expect(replay.result).toMatchObject({ ok: true, code: "already_applied", events: [] });
  const conflict = dispatch(first.state, { ...command, quantity: 2 });
  expect(conflict.result).toMatchObject({ ok: false, code: "transaction_mismatch" });
  expect(conflict.state.inventory.money).toBe(8);
  expect(conflict.state.inventory.quantities["ingredient.onion"]).toBe(1);
});
