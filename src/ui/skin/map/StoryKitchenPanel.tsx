import { useMemo, useState, type CSSProperties } from "react";
import type { PrototypeCatalogue, PrototypeRecipe, PrototypeRules } from "../../../systems/cooking/prototype/index.js";
import type { ContestDefinition } from "../../../systems/economy/contest-judge.js";
import type { RegionalSeasonData } from "../../../systems/map/regional-seasons.js";
import type { GameSessionStoryProgressPort } from "../../screens/game-session-story-progress-port.js";
import { describeStoryDay } from "../../screens/story-day.js";
import { StoryCookingSession, isStoryKitchenUnlocked } from "../../screens/story-cooking-session.js";
import { packsRequired } from "../../screens/story-pack-inventory.js";
import { STORY_KITCHEN_NOTICE, STORY_PACK_RULE_TEXT } from "../../screens/story-cooking-strings.js";
import type { ServiceDayResult } from "../../../systems/economy/customer-service.js";
import shopJa from "../../../../locales/ja/shop.json" with { type: "json" };
import shopEn from "../../../../locales/en/shop.json" with { type: "json" };
import "./story-service.css";

const SHOP_TEXT: Record<"ja" | "en", Record<string, string>> = { ja: shopJa as Record<string, string>, en: shopEn as Record<string, string> };
const SERVICE_TEXT = {
  ja: { serve: "営業する", served: "本日は営業済み", noRecipe: "試食したレシピがあると営業できます", title: "本日の営業結果", customers: "来店", servedCount: "提供", unserved: "提供できず", revenue: "売上", reactions: "お客さんの声", already: "本日はもう営業しました", stockShort: "材料が足りず、提供できないお客さんがいました。仕入れを増やしましょう。" },
  en: { serve: "Open the shop", served: "Already open today", noRecipe: "Taste a recipe first to open the shop", title: "Today's service", customers: "Customers", servedCount: "Served", unserved: "Not served", revenue: "Sales", reactions: "Customer voices", already: "The shop has already opened today", stockShort: "Some customers could not be served for lack of ingredients. Stock up next time." },
} as const;
/** Reaction lines shown in the result card (display only; the counts come from the saved record). */
const MAX_REACTIONS = 6;
/** Player-facing text for serve / end-day failure codes; unknown codes get a generic line (the code stays in data-reason). */
const REASON_TEXT: Record<"ja" | "en", Record<string, string>> = {
  ja: { no_tasted_recipe: "試食したレシピがあると営業できます", service_closed: "本日の営業時間は終わりました", wrong_phase: "今は営業できません", wrong_day: "日付が変わりました。もう一度お試しください", service_simulation_unavailable: "営業の準備ができませんでした", save_write_failed: "保存できませんでした", generic: "うまくいきませんでした。もう一度お試しください" },
  en: { no_tasted_recipe: "Taste a recipe first to open the shop", service_closed: "Today's service is over", wrong_phase: "The shop cannot open right now", wrong_day: "The day changed. Please try again", service_simulation_unavailable: "The shop could not be prepared", save_write_failed: "Could not save", generic: "Something went wrong. Please try again" },
};

/** Read-only result of today's committed service. Values are the saved record; nothing is recalculated here. */
function StoryServiceResult({ sales, lang }: { sales: ServiceDayResult; lang: "ja" | "en" }) {
  const t = SERVICE_TEXT[lang];
  const served = sales.served.reduce((sum, order) => sum + order.quantity, 0);
  const unserved = sales.unserved.reduce((sum, order) => sum + order.quantity, 0);
  const lines = sales.feedback.slice(0, MAX_REACTIONS).map((entry) => SHOP_TEXT[lang][entry.textKey] ?? entry.textKey);
  return (
    <section className="story-service-result" data-role="story.service-result" aria-label={t.title}>
      <strong className="story-service-result__title">{t.title}</strong>
      <dl className="story-service-result__stats">
        <div><dt>{t.customers}</dt><dd data-role="story.service.customers">{served + unserved}</dd></div>
        <div><dt>{t.servedCount}</dt><dd data-role="story.service.served">{served}</dd></div>
        <div><dt>{t.unserved}</dt><dd data-role="story.service.unserved">{unserved}</dd></div>
        <div><dt>{t.revenue}</dt><dd data-role="story.service.revenue">{sales.revenue}</dd></div>
      </dl>
      {served === 0 && unserved > 0 ? <p className="story-service-result__note" data-role="story.service.stock-short">{t.stockShort}</p> : null}
      {lines.length > 0 ? (
        <>
          <span className="story-service-result__label">{t.reactions}</span>
          <ul className="story-service-result__voices">
            {lines.map((line, index) => <li key={index} style={{ "--i": index } as CSSProperties}>{line}</li>)}
          </ul>
        </>
      ) : null}
    </section>
  );
}

export interface StoryKitchenPanelProps {
  port: GameSessionStoryProgressPort;
  catalogue: PrototypeCatalogue;
  rules: PrototypeRules;
  startingRecipe: PrototypeRecipe;
  contests: Record<string, ContestDefinition>;
  calendar: RegionalSeasonData["calendar"];
  completedEventIds: () => readonly string[];
  lang: "ja" | "en";
  /** Item names (story.item.*) by key. */
  text: (key: string) => string;
  onChanged?: () => void;
}

const SEASON_NAME = { ja: { spring: "春", summer: "夏", autumn: "秋", winter: "冬" }, en: { spring: "Spring", summer: "Summer", autumn: "Autumn", winter: "Winter" } } as const;
const CONTEST_ID = "contest.five_land";

/**
 * Minimal, functional story-kitchen screen over the story GameSession: day/season, money, packs (buy / daily rescue), tasting of
 * the starter recipe, contest entry and its score, and "end day". It uses only the story application layer; the full cooking
 * canvas (plating, drag) stays in the shell. Plain controls, no art.
 */
export function StoryKitchenPanel({ port, catalogue, rules, startingRecipe, contests, calendar, completedEventIds, lang, text, onChanged }: StoryKitchenPanelProps) {
  const [, setVersion] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [pendingPurchase, setPendingPurchase] = useState<{ ingredientId: string; transactionId: string } | null>(null);
  const [tasteCount, setTasteCount] = useState(0);
  const [entryCount, setEntryCount] = useState(0);
  const [serving, setServing] = useState(false);
  const refresh = () => { setVersion((value) => value + 1); onChanged?.(); };

  const opened = useMemo(() => StoryCookingSession.open({ host: port, catalogue, rules, startingRecipe, completedEventIds }), [port, catalogue, rules, startingRecipe, completedEventIds, tasteCount]);
  const notice = STORY_KITCHEN_NOTICE[lang];
  if (!isStoryKitchenUnlocked(completedEventIds())) return <p data-role="story.kitchen-locked">{notice.locked}</p>;
  if (!opened.ok) return <p role="alert" data-role="story.error">{opened.reason}</p>;
  const kitchen = opened.value;

  const day = describeStoryDay(calendar, port.gameDay);
  const stock = port.stock();
  const { required, missing } = kitchen.packStatus();
  const starter = packsRequired(startingRecipe, catalogue);
  const fail = (reason: string) => setError(reason);
  const ok = () => { setError(null); refresh(); };
  const result = kitchen.contestResult(contests[CONTEST_ID]!, "entry-1");
  const facts = kitchen.objectiveFacts();
  const nameOf = (id: string) => text(`story.item.${id}`);
  const serviceText = SERVICE_TEXT[lang];
  const todaySales = port.todaySales();
  const hasMenu = port.menuRecipeId() !== undefined;
  const canServe = !todaySales && hasMenu;
  const reasonText = (reason: string): string => REASON_TEXT[lang][reason]
    ?? (/^(recipe_evaluation_failed|missing_|unknown_)/.test(reason) ? REASON_TEXT[lang].service_simulation_unavailable! : REASON_TEXT[lang].generic!);

  return (
    <section data-role="story.kitchen" aria-label="story kitchen" style={{ display: "grid", gap: "0.6rem", padding: "1rem", maxWidth: "46rem", fontFamily: "inherit" }}>
      <header style={{ display: "flex", gap: "1rem", flexWrap: "wrap", alignItems: "baseline" }}>
        <strong data-role="story.day">{lang === "ja" ? `${day.gameDay}日目 ${SEASON_NAME.ja[day.season]} ${day.dayOfSeason}/${day.seasonLengthDays}` : `Day ${day.gameDay} ${SEASON_NAME.en[day.season]} ${day.dayOfSeason}/${day.seasonLengthDays}`}</strong>
        <span data-role="story.money">{lang === "ja" ? "所持金" : "Money"}: {port.money}</span>
        <button type="button" data-role="story.serve" disabled={!canServe || serving} title={todaySales ? serviceText.already : canServe ? undefined : serviceText.noRecipe}
          onClick={() => {
            if (serving) return;
            setServing(true);
            try { const r = port.serveDay(port.gameDay); if (r.ok) ok(); else fail(r.reason); } finally { setServing(false); }
          }}>{todaySales ? serviceText.served : serviceText.serve}</button>
        <button type="button" data-role="story.end-day" onClick={() => { const r = port.advanceDay(port.gameDay); if (r.ok) ok(); else fail(r.reason); }}>{lang === "ja" ? "一日を終える" : "End day"}</button>
      </header>
      {todaySales ? <StoryServiceResult sales={todaySales} lang={lang} /> : null}
      {!todaySales && !hasMenu ? <p data-role="story.serve-hint" style={{ margin: 0, fontSize: "0.85em" }}>{SERVICE_TEXT[lang].noRecipe}</p> : null}
      <p data-role="story.pack-rule" style={{ margin: 0, fontSize: "0.85em" }}>{STORY_PACK_RULE_TEXT[lang]}</p>
      <p style={{ margin: 0 }}>{lang === "ja" ? "料理" : "Dish"}: <span data-role="story.recipe">{kitchen.snapshot.recipe.id}</span></p>
      <ul data-role="story.packs" style={{ margin: 0, paddingLeft: "1.2rem" }}>
        {Object.keys({ ...required, ...stock }).sort().map((id) => (
          <li key={id} data-ingredient={id} data-owned={stock[id] ?? 0} data-required={required[id] ?? 0} data-missing={missing[id] ?? 0}>
            {nameOf(id)}: {stock[id] ?? 0} {lang === "ja" ? "パック" : "packs"}{required[id] ? ` / ${lang === "ja" ? "必要" : "need"} ${required[id]}` : ""}
            {catalogue.ingredients.some((item) => item.id === id) ? <button type="button" data-role={`story.buy.${id}`} style={{ marginLeft: "0.5rem" }}
              onClick={() => { setError(null); setPendingPurchase({ ingredientId: id, transactionId: `buy:${port.gameDay}:${id}:${crypto.randomUUID()}` }); }}>
              {lang === "ja" ? "1パック買う" : "Buy 1 pack"}</button> : null}
          </li>
        ))}
      </ul>
      {pendingPurchase ? (() => {
        const item = catalogue.ingredients.find((entry) => entry.id === pendingPurchase.ingredientId);
        if (!item) return null;
        const title = lang === "ja" ? "食材を購入しますか？" : "Confirm ingredient purchase";
        const confirm = () => {
          const result = port.buyPacks(catalogue, { ingredientId: pendingPurchase.ingredientId, quantity: 1, transactionId: pendingPurchase.transactionId });
          if (result.ok) { setPendingPurchase(null); ok(); } else fail(result.reason);
        };
        return <div role="alertdialog" aria-modal="true" aria-labelledby="story-purchase-title" data-role="story.purchase-confirm" style={{ border: "2px solid #8b6139", borderRadius: "0.5rem", padding: "0.8rem", background: "#fff8e9" }}>
          <strong id="story-purchase-title">{title}</strong>
          <p data-role="story.purchase-summary" style={{ margin: "0.4rem 0" }}>
            {nameOf(item.id)} — {lang === "ja" ? `1パック ${item.costCoinsPerReference} G / 所持金 ${port.money} G` : `1 pack: ${item.costCoinsPerReference} G / Money: ${port.money} G`}
          </p>
          {port.money < item.costCoinsPerReference ? <p role="status">{lang === "ja" ? "所持金が足りません" : "Not enough money"}</p> : null}
          <button type="button" data-role="story.purchase-confirm.accept" disabled={port.money < item.costCoinsPerReference} onClick={confirm}>
            {lang === "ja" ? "購入を確定" : "Confirm purchase"}
          </button>
          <button type="button" data-role="story.purchase-confirm.cancel" onClick={() => setPendingPurchase(null)}>
            {lang === "ja" ? "キャンセル" : "Cancel"}
          </button>
        </div>;
      })() : null}
      <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
        <button type="button" data-role="story.rescue" onClick={() => { const r = port.rescuePacks(catalogue, starter); if (r.ok) ok(); else fail(r.reason); }}>{lang === "ja" ? "救済パックをもらう(1日1回)" : "Rescue packs (once a day)"}</button>
        <button type="button" data-role="story.taste" disabled={Object.keys(missing).length > 0}
          onClick={() => { const r = kitchen.confirmTasting(`story-taste-${crypto.randomUUID()}`); if (r.ok) { setTasteCount(tasteCount + 1); ok(); } else fail(r.reason); }}>{lang === "ja" ? "試食する" : "Taste"}</button>
        <button type="button" data-role="story.contest-entry" disabled={Object.keys(missing).length > 0}
          onClick={() => { const r = kitchen.submitContestEntry(CONTEST_ID, "entry-1"); if (r.ok) { setEntryCount(entryCount + 1); ok(); } else fail(r.reason); }}>{lang === "ja" ? "大会に出品する" : "Enter contest"}</button>
      </div>
      <p data-role="story.facts" style={{ margin: 0 }}>
        {lang === "ja" ? "達成済み" : "Done"}: <span data-role="story.facts.techniques">{facts.completedRecipeExperiments.join(",") || "-"}</span> / <span data-role="story.facts.contests">{facts.completedContestEntries.join(",") || "-"}</span>
      </p>
      <p data-role="story.contest-result" style={{ margin: 0 }}>
        {result.ok && result.value ? `${result.value.rulesVersion}: ${result.value.score} (${result.value.tier})` : lang === "ja" ? "大会: 未出品" : "Contest: not entered"}
      </p>
      {error ? <p role="alert" data-role="story.error" data-reason={error} style={{ margin: 0, color: "#a02020" }}>{error === "insufficient_funds" ? (lang === "ja" ? "所持金が足りません" : "Not enough money") : error.startsWith("insufficient_inventory") ? notice.insufficient : reasonText(error)}</p> : null}
    </section>
  );
}
