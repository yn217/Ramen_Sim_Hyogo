/**
 * PREVIEW ONLY. Development page served by Vite at /shop-preview.html.
 * Not a shipping screen and not wired into the game entry (index.html / PlayableApp).
 *
 * - ShopSimulation is built from the prototype JSON through createShopSimulation.
 * - GameSession is the only state holder. Screens read through ShopScreenController
 *   (getView) and change state only through controller.submit -> GameSession.dispatch.
 * - Starting money, stock quantities and the phase dev button are preview-only values.
 *   Nothing is saved (MemorySavePort, no localStorage). A reload resets the preview.
 */
import { useCallback, useReducer, useState } from "react";
import { createRoot } from "react-dom/client";
import ingredientsJson from "../../../data/ingredients/catalog.prototype.json" with { type: "json" };
import techniquesJson from "../../../data/techniques/catalog.prototype.json" with { type: "json" };
import recipesJson from "../../../data/recipes/examples.prototype.json" with { type: "json" };
import rulesJson from "../../../data/balance/cooking-prototype-rules.json" with { type: "json" };
import simulationConfigJson from "../../../data/balance/simulation-config.json" with { type: "json" };
import { GameSession } from "../../core/application/game-session.js";
import { dayPhaseOf, emptyShopOperations, nextDayPhase } from "../../core/state/shop-operations.js";
import { createShopSimulation } from "../../systems/economy/shop-bootstrap.js";
import { MemorySavePort } from "../../systems/save/save.js";
import { createNewGame } from "../../systems/shell/title-menu.js";
import { ShopScreenController, type ScreenSubmitResult } from "../screens/shop-screens.js";
import { DayResultScreen } from "./DayResultScreen.js";
import { ShopScreen } from "./ShopScreen.js";
import { useTranslate, type UiLocale } from "./use-translate.js";

/** preview only: starting money. */
const PREVIEW_MONEY = 5000;
/** preview only: stock per ingredient, in reference portions. */
const PREVIEW_STOCK_PER_INGREDIENT = 30;

type PreviewScene = "shop" | "result" | "map";

function createPreview() {
  const { simulation, bootstrap } = createShopSimulation({
    ingredients: ingredientsJson,
    techniques: techniquesJson,
    recipes: recipesJson,
    rules: rulesJson,
    simulationConfig: simulationConfigJson,
  });
  // preview only: empty catalog. Shop reads stock from inventory.quantities, not from the catalog.
  const game = createNewGame({ offers: {}, ingredients: {}, techniques: {} }, PREVIEW_MONEY);
  const quantities = Object.fromEntries(
    Object.keys(bootstrap.ingredientUnitCosts).map((ingredientId) => [ingredientId, PREVIEW_STOCK_PER_INGREDIENT]),
  );
  // preview only: start explicitly in "explore" so the phase dev button drives the day flow.
  const state = { ...game, inventory: { ...game.inventory, quantities }, shopOperations: { ...emptyShopOperations(), phase: "explore" as const } };
  const session = new GameSession(state, new MemorySavePort(), undefined, undefined, undefined, simulation);
  const controller = new ShopScreenController({
    readState: () => session.snapshot,
    dispatch: (command) => session.dispatch(command),
    menu: bootstrap.menu,
    simulation,
  });
  return { session, controller };
}

// One session for the lifetime of this page load.
const preview = createPreview();

const pick = (locale: UiLocale, ja: string, en: string): string => (locale === "ja" ? ja : en);

function PreviewApp() {
  const [locale, setLocale] = useState<UiLocale>("ja");
  const [scene, setScene] = useState<PreviewScene>("shop");
  const [notice, setNotice] = useState<string | null>(null);
  const [, rerender] = useReducer((count: number) => count + 1, 0);
  const { t, n } = useTranslate(locale);

  const state = preview.session.snapshot;
  const phase = dayPhaseOf(state);
  const nextPhase = nextDayPhase(phase);

  const onResult = useCallback((result: ScreenSubmitResult) => {
    rerender();
    setNotice(result.ok ? null : result.reasonKey ?? null);
    if (result.nextSceneId === "shop" || result.nextSceneId === "result" || result.nextSceneId === "map") {
      setScene(result.nextSceneId);
    }
  }, []);

  const advancePhase = () => {
    if (nextPhase === undefined) return;
    const result = preview.session.dispatch({
      type: "ADVANCE_PHASE",
      transactionId: `preview:advance:${state.gameDay}:${phase}:${nextPhase}`,
      from: phase,
      to: nextPhase,
    });
    setNotice(result.ok ? null : result.code);
    // The controller only accepts actions for a scene it has entered; entry is phase-gated, so
    // re-enter after every successful phase change (service -> shop, result -> result).
    if (result.ok && (nextPhase === "service" || nextPhase === "result")) {
      const target = nextPhase === "service" ? "shop" : "result";
      if (preview.controller.enter(target).ok) setScene(target);
    }
    rerender();
  };

  const enterScene = (sceneId: "shop" | "result") => {
    const entered = preview.controller.enter(sceneId);
    if (entered.ok) {
      setScene(sceneId);
      setNotice(null);
    } else {
      setNotice(entered.reasonKey ?? null);
    }
    rerender();
  };

  return (
    <main style={{ fontFamily: "system-ui, sans-serif", maxWidth: 960, margin: "0 auto", padding: 16 }}>
      <header style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center", justifyContent: "space-between" }}>
        <strong>{pick(locale, "店プレビュー（開発用・preview only）", "Shop preview (dev, preview only)")}</strong>
        <div role="group" aria-label={pick(locale, "表示言語", "Language")}>
          <button type="button" aria-pressed={locale === "ja"} onClick={() => setLocale("ja")}>日本語</button>{" "}
          <button type="button" aria-pressed={locale === "en"} onClick={() => setLocale("en")}>English</button>
        </div>
      </header>

      <section aria-label={pick(locale, "開発用の操作", "Dev controls")} style={{ margin: "12px 0", padding: 8, border: "1px dashed #888" }}>
        <p style={{ margin: "0 0 8px" }}>
          {pick(locale, "日", "Day")} {n(state.gameDay)} / {pick(locale, "フェーズ", "phase")}: <code>{phase}</code>
          {" · "}{pick(locale, "所持金", "Money")} {t("shop.money.value", { amount: n(state.inventory.money) })}
        </p>
        <button type="button" disabled={nextPhase === undefined} onClick={advancePhase}>
          {nextPhase === undefined
            ? pick(locale, "次のフェーズなし（閉店で進みます）", "No next phase (close the day to continue)")
            : pick(locale, `フェーズを進める → ${nextPhase}（ADVANCE_PHASE）`, `Advance phase → ${nextPhase} (ADVANCE_PHASE)`)}
        </button>
      </section>

      {notice !== null && (
        <p role="status" style={{ color: "#a33" }}>{t(notice)}</p>
      )}

      {scene === "shop" && <ShopScreen locale={locale} state={state} controller={preview.controller} onResult={onResult} />}
      {scene === "result" && <DayResultScreen locale={locale} state={state} controller={preview.controller} onResult={onResult} />}
      {scene === "map" && (
        <section aria-label={pick(locale, "地図（仮）", "Map (placeholder)")}>
          <p>{pick(locale, "地図画面はこのプレビューに含まれません。戻る先の仮表示です。", "The map screen is not part of this preview. This is a placeholder for the back target.")}</p>
          <button type="button" onClick={() => enterScene("shop")}>{pick(locale, "店へ戻る", "Back to shop")}</button>{" "}
          <button type="button" onClick={() => enterScene("result")}>{pick(locale, "結果画面を開く", "Open day result")}</button>
        </section>
      )}
    </main>
  );
}

createRoot(document.getElementById("root")!).render(<PreviewApp />);
