import type { GameState } from "../state/types.js";
import { GameSession } from "./game-session.js";
import type { ExplorationService } from "../../systems/map/exploration-service.js";
import { BasicStockRestockService } from "../../systems/trade/basic-stock-restock.js";
import { loadGame, type SavePort } from "../../systems/save/save.js";
import { createNewGame, type TitleAction } from "../../systems/shell/title-menu.js";
import { TutorialService, type TutorialServiceOptions, type TutorialStep } from "../../systems/tutorial/tutorial-service.js";
import { QuestService, type QuestDefinition } from "../../systems/quests/quest-service.js";
import { PROTOTYPE_QUEST_DEFINITIONS } from "../../systems/quests/prototype-quest-data.js";

export interface GameSessionFactoryOptions {
  savePort: SavePort;
  exploration?: ExplorationService;
  /** Validated by BasicStockRestockService; omitted until BAL01 policy data is supplied. */
  basicStockRestockPolicy?: unknown;
  initialMoney?: number;
  /** Omit until localized tutorial steps are supplied by the content catalog. */
  tutorialSteps?: readonly TutorialStep[];
  tutorialOptions?: TutorialServiceOptions;
  /** Override the bundled draft quest catalog with a different validated content set. */
  questDefinitions?: readonly QuestDefinition[];
}

/** Application composition root shared by title actions and subsequent game sessions. */
export class GameSessionFactory {
  private readonly restock?: BasicStockRestockService;

  constructor(private readonly options: GameSessionFactoryOptions) {
    if (options.basicStockRestockPolicy !== undefined) this.restock = new BasicStockRestockService(options.basicStockRestockPolicy);
  }

  start(action: TitleAction, catalog: GameState["catalog"], slotId = "slot-1"): GameSession {
    const state = action === "new_game"
      ? createNewGame(catalog, this.options.initialMoney ?? 100)
      : loadGame(this.options.savePort, slotId, 1);
    if (!state) throw new Error("save_not_found");
    const tutorial = this.options.tutorialSteps
      ? new TutorialService(this.options.tutorialSteps, state.tutorialProgress, this.options.tutorialOptions)
      : undefined;
    const quests = new QuestService(this.options.questDefinitions ?? PROTOTYPE_QUEST_DEFINITIONS);
    return new GameSession(state, this.options.savePort, this.options.exploration, this.restock, tutorial, undefined, quests);
  }
}
