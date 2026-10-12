import type { GameState } from "../state/types.js";
import { GameSession } from "./game-session.js";
import type { ExplorationService } from "../../systems/map/exploration-service.js";
import { BasicStockRestockService } from "../../systems/trade/basic-stock-restock.js";
import type { SavePort } from "../../systems/save/save.js";
import { createNewGame, type TitleAction } from "../../systems/shell/title-menu.js";

export interface GameSessionFactoryOptions {
  savePort: SavePort;
  exploration?: ExplorationService;
  /** Validated by BasicStockRestockService; omitted until BAL01 policy data is supplied. */
  basicStockRestockPolicy?: unknown;
  initialMoney?: number;
}

/** Application composition root shared by title actions and subsequent game sessions. */
export class GameSessionFactory {
  private readonly restock?: BasicStockRestockService;

  constructor(private readonly options: GameSessionFactoryOptions) {
    if (options.basicStockRestockPolicy !== undefined) this.restock = new BasicStockRestockService(options.basicStockRestockPolicy);
  }

  start(action: TitleAction, catalog: GameState["catalog"], slotId = "slot-1"): GameSession {
    if (action === "new_game") return new GameSession(
      createNewGame(catalog, this.options.initialMoney ?? 100),
      this.options.savePort,
      this.options.exploration,
      this.restock,
    );
    return GameSession.load(this.options.savePort, slotId, this.options.exploration, this.restock);
  }
}
