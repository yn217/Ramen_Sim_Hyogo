import { expect, it } from "vitest";
import { GameSessionFactory } from "../../src/core/application/game-session-factory.js";
import { ExplorationService } from "../../src/systems/map/exploration-service.js";
import { MemorySavePort } from "../../src/systems/save/save.js";

const regionIds = ["region.aoko", "region.shionagi", "region.shirashio", "region.setsurei", "region.suishin"];
const exploration = new ExplorationService(regionIds.map((id) => ({ id })));
const gameCatalog = { offers: {}, ingredients: {}, techniques: {} };

it.each([{ order: regionIds }, { order: [...regionIds].reverse() }])("tracks the five-region quest in any visit order and across save/load", ({ order }) => {
  const savePort = new MemorySavePort();
  const factory = new GameSessionFactory({ savePort, exploration });
  let session = factory.start("new_game", gameCatalog);
  const quest = (id: string) => session.listQuests().find((item) => item.id === id)!;

  expect(quest("quest.main.five_regions").status).toBe("locked");
  session.completeEvent({ id: "PRO001" }, "prologue-once");
  session.trackQuest("quest.main.five_regions");
  expect(quest("quest.main.five_regions")).toMatchObject({ progress: 0, target: 5, status: "active" });

  order.forEach((regionId, index) => {
    session.visitRegion(regionId!, `visit-${regionId}`);
    expect(quest("quest.main.five_regions")).toMatchObject({ progress: index + 1, target: 5 });
    if (index === 0) {
      session.visitRegion(regionId!, `repeat-${regionId}`);
      expect(quest("quest.main.five_regions")).toMatchObject({ progress: 1, target: 5 });
    }
    if (index < 4) expect(quest("quest.main.five_land_entry").status).toBe("locked");
    if (index === 1) {
      session.save("five-regions");
      session = factory.start("continue", gameCatalog, "five-regions");
    }
  });

  expect(quest("quest.main.five_regions")).toMatchObject({ progress: 5, target: 5, status: "complete" });
  expect(quest("quest.main.five_region_clears")).toMatchObject({ progress: 0, target: 5, status: "available" });
  expect(quest("quest.main.five_land_entry").status).toBe("locked");

  session.trackQuest("quest.main.five_region_clears");
  const clears = ["AW002", "HA002", "SE002", "TA002", "TB002"];
  if (order[0] !== regionIds[0]) clears.reverse();
  clears.forEach((eventId, index) => {
    // Test accepted event facts independently of the dialogue/objective UI.
    expect(session.completeEvent({ id: eventId }, "regional-clear").applied).toBe(true);
    expect(session.completeEvent({ id: eventId }, "regional-clear").applied).toBe(false);
    expect(quest("quest.main.five_region_clears")).toMatchObject({ progress: index + 1, target: 5 });
    if (index < 4) expect(quest("quest.main.five_land_entry").status).toBe("locked");
    if (index === 1) {
      session.save("regional-clears");
      session = factory.start("continue", gameCatalog, "regional-clears");
      expect(quest("quest.main.five_region_clears")).toMatchObject({ progress: 2, target: 5, status: "active" });
    }
  });
  expect(quest("quest.main.five_region_clears")).toMatchObject({ progress: 5, target: 5, status: "complete" });
  expect(quest("quest.main.five_land_entry").status).toBe("available");
});
