/**
 * Day-result screen (scene "result"). Display only.
 *
 * Closed-day rows come from the day-result view model; the "end day" button
 * goes through controller.submit. A null reputation "before" value (clamped by
 * the domain) is shown as the after value and delta only.
 */
import type { GameState } from "../../core/state/types.js";

import type { DayResultSceneViewModel, ScreenSubmitResult, ShopScreenController } from "../screens/shop-screens.js";
import type { DayResultReactionView, DayResultRowView } from "../screens/day-result-view-model.js";
import { ActionBar, CountUp, NoticeList, Sparkle, useScreenSubmit } from "./screen-parts.js";
import "./shop-screens.css";
import { useTranslate, type TranslateApi, type UiLocale } from "./use-translate.js";

export interface DayResultScreenProps {
  locale: UiLocale;
  state: GameState;
  controller: ShopScreenController;
  /** Called with every settled submit result. The parent navigates or re-reads state. */
  onResult(result: ScreenSubmitResult): void;
}

export function DayResultScreen({ locale, state, controller, onResult }: DayResultScreenProps) {
  const api = useTranslate(locale);
  const submit = useScreenSubmit(controller, onResult);
  const view = controller.getView("result", state);
  if (view.id !== "result") return null;
  return <DayResultBody view={view} api={api} submit={submit} />;
}

function ReputationLine({ row, api }: { row: DayResultRowView; api: TranslateApi }) {
  const { reputation } = row;
  const after = api.n(reputation.after);
  const delta = api.d(reputation.delta);
  return reputation.showBefore && reputation.before !== null
    ? <>{api.t("result.delta.range", { before: api.n(reputation.before), after, delta })}</>
    : <>{api.t("result.delta.afterOnly", { after, delta })}</>;
}

/** Text shown in place of cost and profit on a pending-close row. */
function pendingNotice(row: DayResultRowView, t: TranslateApi["t"]): string {
  return row.pendingNoticeKey !== null ? t(row.pendingNoticeKey) : "";
}

/** "<customer type>: <reaction>" when the customer type is known, otherwise the reaction alone. */
function reactionLabel(reaction: DayResultReactionView, t: TranslateApi["t"]): string {
  const reactionText = t(reaction.textKey);
  return reaction.archetypeNameKey !== null
    ? t("result.reactions.byArchetype", { archetype: t(reaction.archetypeNameKey), reaction: reactionText })
    : reactionText;
}

function DayResultRow({ row, api, index }: { row: DayResultRowView; api: TranslateApi; index: number }) {
  const { t, n, d } = api;
  const headingId = `result-day-${row.gameDay}`;
  const rowDelay = index * 140;
  return (
    <article
      className={`shop-screen__day-result shop-screen__day-result--${row.status} shop-fx-rise`}
      style={{ animationDelay: `${rowDelay}ms` }}
      aria-labelledby={headingId}
    >
      <h3 id={headingId} className="shop-screen__heading">{t("result.day.title", { day: n(row.gameDay) })}</h3>
      <p className="shop-screen__status shop-fx-slam" style={{ animationDelay: `${rowDelay + 120}ms` }}>{t(row.statusKey)}</p>
      {row.failureReasonKey !== null && <p className="shop-screen__failure">{t(row.failureReasonKey)}</p>}
      {row.reactionNoticeKey !== null && <p className="shop-screen__empty">{t(row.reactionNoticeKey)}</p>}

      <dl className="shop-screen__stats shop-screen__stats--grid">
        <div><dt>{t("result.field.customers")}</dt><dd><CountUp to={row.servedCount + row.unservedCount} render={(v) => t("result.customers.count", { count: n(v) })} /></dd></div>
        <div><dt>{t("result.field.served")}</dt><dd><CountUp to={row.servedCount} render={(v) => n(v)} /></dd></div>
        <div><dt>{t("result.field.unserved")}</dt><dd><CountUp to={row.unservedCount} render={(v) => n(v)} /></dd></div>
        <div>
          <dt>{t("result.field.revenue")}</dt>
          <dd className="shop-fx-money"><CountUp to={row.revenue} render={(v) => t("shop.money.value", { amount: n(v) })} /><Sparkle delayMs={rowDelay + 500} /></dd>
        </div>
        <div>
          <dt>{t("result.field.costOfGoods")}</dt>
          <dd className="shop-fx-money">
            {row.costOfGoods !== null
              ? <><CountUp to={row.costOfGoods} render={(v) => t("shop.money.value", { amount: n(v) })} /><Sparkle delayMs={rowDelay + 620} /></>
              : pendingNotice(row, t)}
          </dd>
        </div>
        <div>
          <dt>{t("result.field.profit")}</dt>
          <dd className="shop-fx-money">
            {row.profit !== null
              ? <><CountUp to={row.profit} render={(v) => t("shop.money.value", { amount: n(v) })} /><Sparkle delayMs={rowDelay + 740} /></>
              : pendingNotice(row, t)}
          </dd>
        </div>
        <div>
          <dt>{t("result.field.fame")}</dt>
          <dd>
            {row.fame.delta !== 0
              ? t("result.delta.range", { before: n(row.fame.before), after: n(row.fame.after), delta: d(row.fame.delta) })
              : n(row.fame.after)}
          </dd>
        </div>
        <div><dt>{t("result.field.reputation")}</dt><dd><ReputationLine row={row} api={api} /></dd></div>
      </dl>

      {row.soldRecipes.length > 0 && (
        <>
          <p className="shop-screen__sub">{t("result.sold.title")}</p>
          <ul className="shop-screen__counts">
            {row.soldRecipes.map((entry) => (
              <li key={entry.recipeId}>{t(entry.nameKey)} {t("result.sold.count", { count: n(entry.quantity) })}</li>
            ))}
          </ul>
        </>
      )}
      {row.stockDelta.length > 0 && (
        <>
          <p className="shop-screen__sub">{t("result.stock.title")}</p>
          <ul className="shop-screen__counts">
            {row.stockDelta.map((entry) => (
              <li key={entry.ingredientId}>{t(entry.nameKey)} {d(entry.delta)}</li>
            ))}
          </ul>
        </>
      )}
      {row.customerReactions.length > 0 && (
        <>
          <p className="shop-screen__sub">{t("result.reactions.title")}</p>
          <ul className="shop-screen__reactions">
            {row.customerReactions.map((reaction, reactionIndex) => (
              <li key={`${reaction.archetypeId ?? ""}|${reaction.textKey}`}>
                <span className="shop-fx-reaction" aria-hidden="true" style={{ animationDelay: `${rowDelay + 500 + reactionIndex * 110}ms` }} />{" "}
                <span>{reactionLabel(reaction, t)}</span> <span>{t("result.reactions.count", { count: n(reaction.count) })}</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </article>
  );
}

interface BodyProps {
  view: DayResultSceneViewModel;
  api: TranslateApi;
  submit: ReturnType<typeof useScreenSubmit>;
}

function DayResultBody({ view, api, submit }: BodyProps) {
  const { t, n } = api;
  const body = view.body;
  const busy = submit.pendingActionId !== null || view.loading;
  return (
    <section className="shop-screen shop-screen--result" aria-labelledby="result-screen-title">
      <header className="shop-screen__header">
        <h2 id="result-screen-title" className="shop-screen__title shop-fx-slam">{t(view.titleKey)}</h2>
        <p className="shop-screen__day">{t("result.day.next", { day: n(body.currentGameDay) })}</p>
      </header>
      <NoticeList notices={view.notices} t={t} />
      {body.days.map((row, index) => <DayResultRow key={row.gameDay} row={row} api={api} index={index} />)}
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
