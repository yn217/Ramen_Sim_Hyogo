import { readFile } from "node:fs/promises";
import { describe, expect, it } from "vitest";
import { TutorialService, type TutorialStep } from "../../src/systems/tutorial/tutorial-service.js";
import type { GameState } from "../../src/core/state/types.js";

const readJson = async <T>(relativePath: string): Promise<T> =>
  JSON.parse(await readFile(new URL(relativePath, import.meta.url), "utf8")) as T;

describe("TUT01 prototype content", () => {
  it("keeps each prompt localized and walks the documented story-to-map operation sequence", async () => {
    const catalog = await readJson<{ schemaVersion: number; status: string; steps: TutorialStep[] }>("../../data/tutorial/tutorial-steps.prototype.json");
    const ja = await readJson<Record<string, string>>("../../locales/ja/cooking-prototype.json");
    const en = await readJson<Record<string, string>>("../../locales/en/cooking-prototype.json");
    expect(catalog).toMatchObject({ schemaVersion: 1, status: "draft_content" });
    expect(catalog.steps.every((step) => ja[step.promptTextKey] && en[step.promptTextKey])).toBe(true);

    let scene = "story";
    const service = new TutorialService(catalog.steps, undefined, { selectContextScene: () => scene });
    const state = {} as GameState;
    const complete = (id: string) => service.complete(id, state);
    expect(service.next(state)?.id).toBe("TUT01_PROLOGUE");
    service.onEventCompleted("PRO001");
    complete("TUT01_PROLOGUE");
    scene = "cooking";
    expect(service.next(state)?.id).toBe("TUT01_SELECT_SOUP");
    service.onCommandCommitted({ type: "SET_COMPONENT", component: "soup", value: "broth-1" });
    complete("TUT01_SELECT_SOUP");
    expect(service.next(state)?.id).toBe("TUT01_ADD_TOPPING");
    service.onCommandCommitted({ type: "ADD_TOPPING", slot: 0, ingredientId: "ing-1" });
    complete("TUT01_ADD_TOPPING");
    expect(service.next(state)?.id).toBe("TUT01_TASTE");
    service.onCommandCommitted({ type: "CONFIRM_TASTING", transactionId: "taste-1", recipeId: "draft", recipeRevision: 1 });
    complete("TUT01_TASTE");
    scene = "map";
    expect(service.next(state)?.id).toBe("TUT01_EXPLORE");
    service.onEventCompleted("MAP_REGION_VISITED");
    complete("TUT01_EXPLORE");
    expect(service.next(state)).toBeNull();
  });
});
