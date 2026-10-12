import { emptyRecipe, validateRecipe, type IngredientId, type Recipe } from "../domain.js";

export type RecipeComponent = "soup" | "noodles" | "tare" | "oil" | "vessel";

export type RecipeCommand =
  | { type: "ADD_TOPPING"; slot: number; ingredientId: IngredientId }
  | { type: "REMOVE_TOPPING"; slot: number }
  | { type: "SET_COMPONENT"; component: RecipeComponent; value: string | undefined }
  | { type: "UNDO" }
  | { type: "REDO" };

export type RecipeEditErrorCode =
  | "topping_slot_out_of_range"
  | "topping_slots_must_be_exactly_12"
  | "invalid_component"
  | "nothing_to_undo"
  | "nothing_to_redo";

export class RecipeEditError extends Error {
  readonly code: RecipeEditErrorCode;

  constructor(code: RecipeEditErrorCode) {
    super(code);
    this.name = "RecipeEditError";
    this.code = code;
  }
}

export interface RecipeEditorState {
  readonly recipe: Recipe;
  readonly undoStack: readonly Recipe[];
  readonly redoStack: readonly Recipe[];
}

const cloneRecipe = (recipe: Recipe): Recipe => ({
  ...recipe,
  toppings: [...recipe.toppings],
  appliedTechniques: { ...recipe.appliedTechniques },
});

const assertSlot = (slot: number): void => {
  if (!Number.isInteger(slot) || slot < 0 || slot >= 12) {
    throw new RecipeEditError("topping_slot_out_of_range");
  }
};

const assertRecipe = (recipe: Recipe): void => {
  try {
    validateRecipe(recipe);
  } catch (error) {
    const code = error instanceof Error ? error.message : "topping_slots_must_be_exactly_12";
    throw new RecipeEditError(code === "topping_slots_must_be_exactly_12" ? code : "topping_slots_must_be_exactly_12");
  }
};

function applyEdit(recipe: Recipe, command: Exclude<RecipeCommand, { type: "UNDO" } | { type: "REDO" }>): Recipe {
  const next = cloneRecipe(recipe);
  if (command.type === "ADD_TOPPING") {
    assertSlot(command.slot);
    next.toppings[command.slot] = command.ingredientId;
    delete next.appliedTechniques[command.slot];
  } else if (command.type === "REMOVE_TOPPING") {
    assertSlot(command.slot);
    next.toppings[command.slot] = null;
    delete next.appliedTechniques[command.slot];
  } else if (["soup", "noodles", "tare", "oil", "vessel"].includes(command.component)) {
    if (command.value === undefined) delete next[command.component];
    else next[command.component] = command.value;
  } else {
    throw new RecipeEditError("invalid_component");
  }
  assertRecipe(next);
  return next;
}

export class RecipeEditor {
  readonly state: RecipeEditorState;

  constructor(recipe: Recipe = emptyRecipe()) {
    assertRecipe(recipe);
    this.state = { recipe: cloneRecipe(recipe), undoStack: [], redoStack: [] };
  }


  execute(command: RecipeCommand): RecipeEditor {
    if (command.type === "UNDO") {
      const previous = this.state.undoStack.at(-1);
      if (!previous) throw new RecipeEditError("nothing_to_undo");
      return new RecipeEditorStateBuilder(previous, this.state.undoStack.slice(0, -1), [this.state.recipe, ...this.state.redoStack]).build();
    }
    if (command.type === "REDO") {
      const next = this.state.redoStack[0];
      if (!next) throw new RecipeEditError("nothing_to_redo");
      return new RecipeEditorStateBuilder(next, [...this.state.undoStack, this.state.recipe], this.state.redoStack.slice(1)).build();
    }
    const next = applyEdit(this.state.recipe, command);
    return new RecipeEditorStateBuilder(next, [...this.state.undoStack, this.state.recipe], []).build();
  }
}

class RecipeEditorStateBuilder {
  constructor(private readonly recipe: Recipe, private readonly undoStack: readonly Recipe[], private readonly redoStack: readonly Recipe[]) {}
  build(): RecipeEditor {
    const editor = Object.create(RecipeEditor.prototype) as RecipeEditor;
    Object.defineProperty(editor, "state", { value: { recipe: cloneRecipe(this.recipe), undoStack: this.undoStack.map(cloneRecipe), redoStack: this.redoStack.map(cloneRecipe) }, enumerable: true });
    return editor;
  }
}
