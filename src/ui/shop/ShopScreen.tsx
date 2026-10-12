/**
 * Pre-service shop screen (scene "shop"). Display only.
 *
 * The view is read from the injected controller on every render, and every
 * button goes through controller.submit. Domain state is never copied here.
 */
import type { GameState } from "../../core/state/types.js";
import type { ScreenSubmitResult, ShopScreenController, ShopSceneViewModel } from "../screens/shop-screens.js";
import { ActionBar, NoticeList, useScreenSubmit } from "./screen-parts.js";
import "./shop-screens.css";
import { useTranslate, type UiLocale } from "./use-translate.js";

export interface ShopScreenProps {
  locale: UiLocale;
  state: GameState;
  controller: ShopScreenController;
  /** Called with every settled submit result. The parent navigates or re-reads state. */
  onResult(result: ScreenSubmitResult): void;
}

export function ShopScreen({ locale, state, controller, onResult }: ShopScreenProps) {
  const { t, n } = useTranslate(locale);
  const submit = useScreenSubmit(controller, onResult);
  const view = controller.getView("shop", state);
  if (view.id !== "shop") return null;
  return <ShopScreenBody view={view} t={t} n={n} submit={submit} />;
}

type Translate = ReturnType<typeof useTranslate>["t"];
type Format = ReturnType<typeof useTranslate>["n"];

interface BodyProps {
  view: ShopSceneViewModel;
  t: Translate;
  n: Format;
  submit: ReturnType<typeof useScreenSubmit>;
}

function ShopScreenBody({ view, t, n, submit }: BodyProps) {
  const body = view.body;
  const forecast = body.forecast;
  const busy = submit.pendingActionId !== null || view.loading;
  return (
    <section className="shop-screen shop-screen--shop" aria-labelledby="shop-screen-title">
      <header className="shop-screen__header">
        <h2 id="shop-screen-title" className="shop-screen__title">{t(view.titleKey)}</h2>
        <p className="shop-screen__day">{t("shop.day", { day: n(body.gameDay) })}</p>
      </header>

      <section className="shop-screen__panel" aria-labelledby="shop-status-heading">
        <h3 id="shop-status-heading" className="shop-screen__heading">{t("shop.section.status")}</h3>
        <dl className="shop-screen__stats">
          <div><dt>{t("shop.money.label")}</dt><dd>{t("shop.money.value", { amount: n(body.money) })}</dd></div>
          <div><dt>{t("shop.fame.label")}</dt><dd>{n(body.fame)}</dd></div>
          <div><dt>{t("shop.reputation.label")}</dt><dd>{n(body.reputation)}</dd></div>
        </dl>
      </section>

      <section className="shop-screen__panel" aria-labelledby="shop-menu-heading">
        <h3 id="shop-menu-heading" className="shop-screen__heading">{t("shop.section.menu")}</h3>
        {body.emptyMenuKey !== null ? (
          <p className="shop-screen__empty">{t(body.emptyMenuKey)}</p>
        ) : (
          <ul className="shop-screen__menu">
            {body.menu.map((row) => (
              <li key={row.recipeId} className={`shop-screen__menu-row${row.soldOut ? " shop-screen__menu-row--soldout" : ""}`}>
                <h4 className="shop-screen__menu-name">{t(row.nameKey)}</h4>
                <dl className="shop-screen__menu-figures">
                  <div><dt>{t("shop.menu.price")}</dt><dd>{t("shop.money.value", { amount: n(row.price) })}</dd></div>
                  <div><dt>{t("shop.menu.cost")}</dt><dd>{t("shop.money.value", { amount: n(row.cost) })}</dd></div>
                  <div><dt>{t("shop.menu.margin")}</dt><dd>{t("shop.money.value", { amount: n(row.margin) })}</dd></div>
                </dl>
                {row.servable !== null && (
                  <p className="shop-screen__servable">{t("shop.menu.servable", { count: n(row.servable) })}</p>
                )}
                {row.warningKeys.length > 0 && (
                  <ul className="shop-screen__warnings">
                    {row.warningKeys.map((key) => <li key={key}>{t(key)}</li>)}
                  </ul>
                )}
                {row.ingredients.length > 0 && (
                  <>
                    <p className="shop-screen__sub">{t("shop.menu.ingredients")}</p>
                    <ul className="shop-screen__ingredients">
                      {row.ingredients.map((ingredient) => (
                        <li key={ingredient.ingredientId} className={ingredient.sufficient ? "" : "shop-screen__ingredient--short"}>
                          <span>{t(ingredient.nameKey)}</span>{" "}
                          <span>{t("shop.menu.ingredientCount", { owned: n(ingredient.owned), required: n(ingredient.required) })}</span>
                        </li>
                      ))}
                    </ul>
                  </>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="shop-screen__panel" aria-labelledby="shop-forecast-heading">
        <h3 id="shop-forecast-heading" className="shop-screen__heading">{t("shop.section.forecast")}</h3>
        <p className="shop-screen__forecast-label">{t(forecast.labelKey)}</p>
        {forecast.status === "unavailable" ? (
          <p className="shop-screen__empty">{t(forecast.reasonKey)}</p>
        ) : forecast.totalCustomers === 0 ? (
          <p className="shop-screen__empty">{t("shop.forecast.zero")}</p>
        ) : (
          <>
            <p className="shop-screen__total">{t("shop.forecast.total", { count: n(forecast.totalCustomers) })}</p>
            <p className="shop-screen__sub">{t("shop.forecast.byArchetype")}</p>
            <ul className="shop-screen__counts">
              {forecast.byArchetype.map((entry) => (
                <li key={entry.archetypeId}>{t(entry.nameKey)} {n(entry.count)}</li>
              ))}
            </ul>
            <p className="shop-screen__sub">{t("shop.forecast.byRecipe")}</p>
            <ul className="shop-screen__counts">
              {forecast.byRecipe.map((entry) => (
                <li key={entry.recipeId}>{t(entry.nameKey)} {n(entry.count)}</li>
              ))}
            </ul>
          </>
        )}
      </section>

      <NoticeList notices={view.notices} t={t} />
      <ActionBar
        sceneId={view.id}
        actions={view.actions}
        busy={busy}
        pendingActionId={submit.pendingActionId}
        errorKey={submit.errorKey}
        t={t}
        onPress={submit.submit}
      />
    </section>
  );
}
