import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import "../fx/bubble-fx.css";
import "../fx/koharu-hop.css";

/** Typewriter speed for Koharu's speech bubble, in code points per second. */
const TYPE_CHARS_PER_SECOND = 45;
const CHIP_LIFETIME_MS = 1200;

/** True when the element sits under [data-reduced-motion="true"] or the OS asks for reduced motion. */
function prefersReducedMotion(el: Element | null): boolean {
  if (el?.closest('[data-reduced-motion="true"]')) return true;
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/** Extracts the first number in a currency string ("1,240G" -> 1240), or null when there is none. */
function parseAmount(value: string): number | null {
  const match = /-?\d[\d,]*(?:\.\d+)?/.exec(value);
  if (!match) return null;
  const amount = Number(match[0].replace(/,/g, ""));
  return Number.isFinite(amount) ? amount : null;
}

/** Mockup-style frame drawn from a generated SVG 9-slice (assets/ui-parts/frames); see scripts/generate_mockup_frames.py. */
export function MockFrame({ kind, className = "", children }: { kind: "panel" | "plate" | "dark"; className?: string; children?: ReactNode }) {
  return <div className={`skin-nine mock-frame mock-${kind} ${className}`}><div className="skin-nine-content">{children}</div></div>;
}

export function GamePanelFrame({ children, className = "", id, ariaLabel }: { children: ReactNode; className?: string; id?: string; ariaLabel?: string }) {
  return <section id={id} aria-label={ariaLabel} className={`ks-window ${className}`}><MockFrame kind="panel" className="game-panel-skin">{children}</MockFrame></section>;
}

/** Currency readout: bounces and shows a +/- chip when the value changes after mount. */
function CurrencyDisplay({ currency, showCoin }: { currency: string; showCoin: boolean }) {
  const labelRef = useRef<HTMLSpanElement>(null);
  const lastCurrencyRef = useRef<string | null>(null);
  const chipTimerRef = useRef(0);
  const chipIdRef = useRef(0);
  const [chip, setChip] = useState<{ id: number; text: string; up: boolean } | null>(null);

  useEffect(() => {
    const previous = lastCurrencyRef.current;
    lastCurrencyRef.current = currency;
    if (previous === null || previous === currency) return;
    const label = labelRef.current;
    if (!label || prefersReducedMotion(label)) return;

    if (typeof label.animate === "function") {
      label.animate(
        [
          { scale: 1, textShadow: "0 0 0 rgba(255, 200, 80, 0)" },
          { scale: 1.14, textShadow: "0 0 14px rgba(255, 200, 80, 0.95)", offset: 0.4 },
          { scale: 1, textShadow: "0 0 0 rgba(255, 200, 80, 0)" }
        ],
        { duration: 600, easing: "ease-out" }
      );
    }

    const before = parseAmount(previous);
    const after = parseAmount(currency);
    if (before !== null && after !== null && after !== before) {
      const diff = after - before;
      chipIdRef.current += 1;
      window.clearTimeout(chipTimerRef.current);
      setChip({ id: chipIdRef.current, text: `${diff > 0 ? "+" : "−"}${Math.abs(diff).toLocaleString("en-US")}`, up: diff > 0 });
      chipTimerRef.current = window.setTimeout(() => setChip(null), CHIP_LIFETIME_MS);
    }
  }, [currency]);

  useEffect(() => () => window.clearTimeout(chipTimerRef.current), []);

  return <span className="coin-display" data-role="kitchen.currency">
    <MockFrame kind="dark"><span ref={labelRef} className={`coin-label${showCoin ? "" : " coin-label-basket"}`}>{showCoin ? <><span aria-hidden="true" className="coin-glyph">●</span>{currency}</> : currency}</span></MockFrame>
    {chip ? <span key={chip.id} aria-hidden="true" className={`coin-delta ${chip.up ? "is-up" : "is-down"}`}>{chip.text}</span> : null}
  </span>;
}

export function GameTopNav({ label, cooking, map, shop, events, currency, showCoin = true, onMap, onShop }: { label: string; cooking: string; map: string; shop: string; events: string; currency: string; showCoin?: boolean; onMap?: () => void; onShop?: () => void }) {
  const items = [{ id: "map", text: map, icon: "🗺" }, { id: "cooking", text: cooking, icon: "🍜" }, { id: "shop", text: shop, icon: "🏪" }, { id: "events", text: events, icon: "⚑" }] as const;
  return <div className="top-game-nav">
    <nav aria-label={label} className="mock-nav">
      {items.map((item) => <button key={item.id} type="button" className="mock-nav-item" data-id={item.id} aria-current={item.id === "cooking" ? "page" : undefined} disabled={item.id === "events" || (item.id === "map" && !onMap) || (item.id === "shop" && !onShop)} onClick={item.id === "map" ? onMap : item.id === "shop" ? onShop : undefined}><span aria-hidden="true">{item.icon}</span>{item.text}</button>)}
    </nav>
    <CurrencyDisplay currency={currency} showCoin={showCoin} />
  </div>;
}

/**
 * Speech bubble with a typewriter reveal for string content. The full text stays in a visually-hidden live region;
 * the animated copy is aria-hidden. Hidden trailing characters keep the layout identical from the first frame.
 * A click completes the reveal. Each text change gets a small scale pop.
 */
function SpeechBubble({ name, children }: { name: string; children: ReactNode }) {
  const bubbleRef = useRef<HTMLDivElement>(null);
  const rafRef = useRef(0);
  const mountedRef = useRef(false);
  const text = typeof children === "string" ? children : null;
  const chars = text === null ? [] : Array.from(text);
  const total = chars.length;
  const [typed, setTyped] = useState<{ text: string; count: number }>({ text: "", count: 0 });
  const speakCountRef = useRef(0);
  const hopTimerRef = useRef(0);
  /** Portrait that received the hop class, so unmount can remove it (bubbleRef is already null in cleanup). */
  const hoppedPortraitRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (text === null) return;
    const full = Array.from(text).length;
    if (prefersReducedMotion(bubbleRef.current)) {
      setTyped({ text, count: full });
      return;
    }
    setTyped({ text, count: 0 });
    const start = performance.now();
    const tick = (now: number) => {
      const count = Math.min(full, Math.floor(((now - start) * TYPE_CHARS_PER_SECOND) / 1000));
      setTyped((prev) => (prev.text === text && prev.count === count ? prev : { text, count }));
      rafRef.current = count < full ? requestAnimationFrame(tick) : 0;
    };
    rafRef.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafRef.current);
  }, [text]);

  useEffect(() => {
    if (!mountedRef.current) {
      mountedRef.current = true;
      return;
    }
    const el = bubbleRef.current;
    if (!el || text === null || prefersReducedMotion(el) || typeof el.animate !== "function") return;
    const pop = el.animate([{ scale: 0.96 }, { scale: 1.02, offset: 0.55 }, { scale: 1 }], { duration: 320, easing: "ease-out" });
    return () => pop.cancel();
  }, [text]);

  // Koharu hops once per text change. The hop runs on the portrait root (translate/scale only, never transform).
  useEffect(() => {
    if (text === null) return;
    const portrait = bubbleRef.current?.closest<HTMLElement>(".ks-portrait");
    if (!portrait || prefersReducedMotion(portrait)) return;
    speakCountRef.current += 1;
    portrait.dataset.speak = String(speakCountRef.current);
    portrait.classList.remove("ks-hop");
    void portrait.offsetWidth;
    portrait.classList.add("ks-hop");
    window.clearTimeout(hopTimerRef.current);
    if (hoppedPortraitRef.current && hoppedPortraitRef.current !== portrait) hoppedPortraitRef.current.classList.remove("ks-hop");
    hoppedPortraitRef.current = portrait;
    hopTimerRef.current = window.setTimeout(() => portrait.classList.remove("ks-hop"), 420);
  }, [text]);

  useEffect(() => () => {
    cancelAnimationFrame(rafRef.current);
    window.clearTimeout(hopTimerRef.current);
  }, []);

  const finish = () => {
    if (text === null) return;
    cancelAnimationFrame(rafRef.current);
    rafRef.current = 0;
    setTyped({ text, count: total });
  };

  const shown = text === null ? 0 : typed.text === text ? Math.min(typed.count, total) : 0;

  return <div className="ks-bubble" ref={bubbleRef} onClick={finish}>
    <span className="ks-bubble-name">{name}</span>
    <p>{text === null ? children : <>
      <span aria-hidden="true">{chars.slice(0, shown).join("")}<span className="ks-bubble-rest">{chars.slice(shown).join("")}</span></span>
      <span className="ks-visually-hidden" aria-live="polite">{text}</span>
    </>}</p>
  </div>;
}

export function CharacterSidebar({ label, name, portrait, children }: { label: string; name: string; portrait: string; children: ReactNode }) {
  return <aside className="character-panel ks-portrait" aria-label={label}>
    <div className="ks-portrait-crop"><img src={portrait} alt={name} draggable={false} /></div>
    <SpeechBubble name={name}>{children}</SpeechBubble>
  </aside>;
}

export function CookingWorkbenchLayout({ children }: { children: ReactNode }) {
  return <div className="kitchen-layout">{children}</div>;
}

export function GameButton({ children, disabled, onClick, tone = "secondary" }: { children: ReactNode; disabled?: boolean; onClick?: () => void; tone?: "primary" | "secondary" }) {
  return <button className={`${tone}-button`} type="button" disabled={disabled} onClick={onClick}>{children}</button>;
}

export function PrimaryActionBar({ children }: { children: ReactNode }) {
  return <div className="primary-action-bar">{children}</div>;
}

export function IngredientCard({ name, amount, selected, onClick, icon, disabled = false }: { name: string; amount: string; selected: boolean; onClick: () => void; icon: string; disabled?: boolean }) {
  return <button type="button" className={`ingredient-card ${selected ? "selected" : ""}`} onClick={onClick} aria-pressed={selected} disabled={disabled}>
    <span className="ingredient-art" aria-hidden="true">{icon}</span><strong>{name}</strong><small>{amount}</small>
  </button>;
}

export function StatBar({ label, value }: { label: string; value: number | string }) {
  const numericValue = typeof value === "number" ? value : 0;
  return <div className="score-cell"><span>{label}</span><strong>{value}</strong><i><b style={{ width: `${numericValue}%` }} /></i></div>;
}

export function UsedIngredientGrid({ children, label }: { children: ReactNode; label: string }) {
  return <div className="used-ingredient-grid" role="group" aria-label={label}>{children}</div>;
}

export function BowlStage({ children }: { children: ReactNode }) {
  return <div className="ramen-preview-stage">{children}</div>;
}

export function RecipeSummaryPanel({ children }: { children: ReactNode }) {
  return <div className="recipe-summary-panel">{children}</div>;
}

export function TasteStatList({ children }: { children: ReactNode }) {
  return <div className="taste-stat-list">{children}</div>;
}

export function BowlInfoPanel({ children }: { children: ReactNode }) {
  return <div className="bowl-info-panel">{children}</div>;
}

export function FlavorMemoPanel({ children }: { children: ReactNode }) {
  return <div className="flavor-memo-panel">{children}</div>;
}

export function IngredientCardGrid({ children }: { children: ReactNode }) {
  return <div className="ingredient-palette-panel">{children}</div>;
}

export function RecipeInspectorPanel({ children, label }: { children: ReactNode; label: string }) {
  return <aside className="control-column" aria-label={label}>{children}</aside>;
}

export function AutoPlatingButton({ label, disabled, onClick }: { label: string; disabled?: boolean; onClick?: () => void }) {
  return <GameButton {...(disabled !== undefined ? { disabled } : {})} {...(onClick ? { onClick } : {})}>{label}</GameButton>;
}

export function ResetPlatingButton({ label }: { label: string }) {
  return <GameButton disabled>{label}</GameButton>;
}

export function TasteButton({ children, disabled, onClick }: { children: ReactNode; disabled: boolean; onClick: () => void }) {
  return <GameButton tone="primary" disabled={disabled} onClick={onClick}>{children}</GameButton>;
}

export function SaveButton({ children, onClick }: { children: ReactNode; onClick: () => void }) {
  return <GameButton onClick={onClick}>{children}</GameButton>;
}

export function RegisterForSaleButton({ label }: { label: string }) {
  return <GameButton disabled>{label}</GameButton>;
}
