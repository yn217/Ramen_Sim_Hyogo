import { describe, expect, it } from "vitest";
import { RecipeEditError, RecipeEditor } from "../../src/systems/cooking/recipes/index.js";

describe("RecipeEditor", () => {
  it("edits separated components and toppings without mutating prior state", () => {
    const initial = new RecipeEditor();
    const edited = initial
      .execute({ type: "SET_COMPONENT", component: "soup", value: "soup.shoyu" })
      .execute({ type: "SET_COMPONENT", component: "vessel", value: "vessel.bowl" })
      .execute({ type: "ADD_TOPPING", slot: 0, ingredientId: "ingredient.negi" });

    expect(initial.state.recipe.soup).toBeUndefined();
    expect(edited.state.recipe.soup).toBe("soup.shoyu");
    expect(edited.state.recipe.vessel).toBe("vessel.bowl");
    expect(edited.state.recipe.toppings[0]).toBe("ingredient.negi");
  });

  it("rejects slots outside the twelve-slot boundary", () => {
    expect(() => new RecipeEditor().execute({ type: "ADD_TOPPING", slot: 12, ingredientId: "ingredient.x" })).toThrowError(new RecipeEditError("topping_slot_out_of_range"));
  });

  it("supports immutable undo and redo, clearing redo after a new edit", () => {
    const first = new RecipeEditor().execute({ type: "ADD_TOPPING", slot: 0, ingredientId: "ingredient.a" });
    const undone = first.execute({ type: "UNDO" });
    expect(undone.state.recipe.toppings[0]).toBeNull();
    const redone = undone.execute({ type: "REDO" });
    expect(redone.state.recipe.toppings[0]).toBe("ingredient.a");
    const branched = redone.execute({ type: "REMOVE_TOPPING", slot: 0 });
    expect(() => branched.execute({ type: "REDO" })).toThrowError(new RecipeEditError("nothing_to_redo"));
  });
});
