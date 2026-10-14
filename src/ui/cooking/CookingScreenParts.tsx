import type { ReactNode } from "react";

/** Mockup-style frame drawn from a generated SVG 9-slice (assets/ui-parts/frames); see scripts/generate_mockup_frames.py. */
export function MockFrame({ kind, className = "", children }: { kind: "panel" | "plate" | "dark"; className?: string; children?: ReactNode }) {
  return <div className={`skin-nine mock-frame mock-${kind} ${className}`}><div className="skin-nine-content">{children}</div></div>;
}

export function GamePanelFrame({ children, className = "", id, ariaLabel }: { children: ReactNode; className?: string; id?: string; ariaLabel?: string }) {
  return <section id={id} aria-label={ariaLabel} className={`ks-window ${className}`}><MockFrame kind="panel" className="game-panel-skin">{children}</MockFrame></section>;
}

export function GameTopNav({ label, cooking, map, shop, events, currency, showCoin = true, onMap, onShop }: { label: string; cooking: string; map: string; shop: string; events: string; currency: string; showCoin?: boolean; onMap?: () => void; onShop?: () => void }) {
  const items = [{ id: "map", text: map, icon: "🗺" }, { id: "cooking", text: cooking, icon: "🍜" }, { id: "shop", text: shop, icon: "🏪" }, { id: "events", text: events, icon: "⚑" }] as const;
  return <div className="top-game-nav">
    <nav aria-label={label} className="mock-nav">
      {items.map((item) => <button key={item.id} type="button" className="mock-nav-item" data-id={item.id} aria-current={item.id === "cooking" ? "page" : undefined} disabled={item.id === "events" || (item.id === "map" && !onMap) || (item.id === "shop" && !onShop)} onClick={item.id === "map" ? onMap : item.id === "shop" ? onShop : undefined}><span aria-hidden="true">{item.icon}</span>{item.text}</button>)}
    </nav>
    <span className="coin-display" data-role="kitchen.currency"><MockFrame kind="dark"><span className={`coin-label${showCoin ? "" : " coin-label-basket"}`}>{showCoin ? <><span aria-hidden="true" className="coin-glyph">●</span>{currency}</> : currency}</span></MockFrame></span>
  </div>;
}

/**
 * Koharu on the cooking screen: the portrait is cropped by a window so only head to waist shows (the legs are never drawn),
 * and the speech bubble sits over the cut line with her name tag. Position and scale live in CSS custom properties
 * (--ks-portrait-*), so replacing the standing art only means retuning those.
 */
export function CharacterSidebar({ label, name, portrait, children }: { label: string; name: string; portrait: string; children: ReactNode }) {
  return <aside className="character-panel ks-portrait" aria-label={label}>
    <div className="ks-portrait-crop"><img src={portrait} alt={name} draggable={false} /></div>
    <div className="ks-bubble"><span className="ks-bubble-name">{name}</span><p>{children}</p></div>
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

