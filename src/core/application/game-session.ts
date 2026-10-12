import { dispatch, type GameCommand } from "../state/commands.js";
import type { GameState, CommandResult } from "../state/types.js";
import { RecipeEditor, type RecipeCommand, type RecipeEditorState } from "../../systems/cooking/recipes/recipe-editor.js";
import { RecipeHistory } from "../../systems/cooking/history/recipe-history.js";
import { loadGame, saveGame, type SavePort, type SaveRecord } from "../../systems/save/save.js";
import { EventEngine, type GameEvent, type EventContext, type EventResult } from "../../systems/events/event-engine.js";

export class GameSession {
  private editor: RecipeEditor;

  constructor(private state: GameState, private readonly savePort: SavePort) {
    this.editor = state.recipeEditorState ? GameSession.restoreEditor(state.recipeEditorState) : new RecipeEditor(state.recipe);
    this.state = { ...state, recipe: this.editor.state.recipe, recipeEditorState: this.editor.state };
  }

  get snapshot(): GameState { return structuredClone(this.state); }
  get recipeEditor(): RecipeEditor { return this.editor; }

  completeEvent(event: GameEvent, occurrenceId: string, context: EventContext = {}): EventResult {
    const progress = this.state.storyProgress ?? { completedEventIds: [], unlockedIngredientIds: [], unlockedTechniqueIds: [], flags: [], occurrenceHistory: [] };
    const engine = new EventEngine({ ...structuredClone(progress), money: this.state.inventory.money });
    const result = engine.complete(event, occurrenceId, context);
    if (result.applied) {
      const { money, ...storyProgress } = result.state;
      this.state = { ...this.state, storyProgress, inventory: { ...this.state.inventory, money } };
    }
    return result;
  }

  private static restoreEditor(state: RecipeEditorState): RecipeEditor {
    const editor = Object.create(RecipeEditor.prototype) as RecipeEditor;
    Object.defineProperty(editor, "state", { value: structuredClone(state), enumerable: true });
    return editor;
  }

  editRecipe(command: RecipeCommand): GameState {
    this.editor = this.editor.execute(command);
    this.state = { ...this.state, recipe: this.editor.state.recipe, recipeRevision: this.state.recipeRevision + 1, recipeEditorState: this.editor.state };
    return this.snapshot;
  }

  dispatch(command: GameCommand): CommandResult {
    const result = dispatch(this.state, command);
    if (result.result.ok) {
      this.state = result.state;
      this.state = { ...this.state, recipeEditorState: this.editor.state };
      if (result.result.code === "applied" && result.result.score) {
        const history = new RecipeHistory(this.state.recipeHistory);
        const entry = history.record({
          recipeId: command.type === "CONFIRM_TASTING" ? command.recipeId : "draft",
          name: command.type === "CONFIRM_TASTING" ? command.recipeId : "draft",
          gameDay: this.state.gameDay,
          recipe: this.state.recipe,
          score: result.result.score,
          ...(command.type === "CONFIRM_TASTING" && command.improvementReasonKey ? { improvementReason: command.improvementReasonKey } : {}),
        });
        this.state = { ...this.state, recipeHistory: entry.list() };
      }
    }
    return result.result;
  }

  save(slotId = "slot-1", now?: Date): SaveRecord { return saveGame(this.savePort, slotId, this.state, now); }

  static load(savePort: SavePort, slotId = "slot-1"): GameSession {
    const state = loadGame(savePort, slotId, 1);
    if (!state) throw new Error("save_not_found");
    return new GameSession(state, savePort);
  }
}
