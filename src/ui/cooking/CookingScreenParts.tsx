import type { ReactNode } from "react";
import { NineSliceFrame } from "../skin/primitives.js";
import { SkinImage } from "../skin/primitives.js";
import { getRole, statePart } from "../skin/skin-data.js";
import { TopMenuTabs } from "../skin/hud/TopMenuTabs.js";

const cookingTabSkin = getRole("tab.cooking", "stateSprite");

export function GamePanelFrame({ children, className = "", id, ariaLabel }: { children: ReactNode; className?: string; id?: string; ariaLabel?: string }) {
  return <section id={id} aria-label={ariaLabel} className={`panel decorative-panel ${className}`}><NineSliceFrame role="window.dialogue" scale={0.11} width="100%" className="game-panel-skin">{children}</NineSliceFrame></section>;
}

export function GameTopNav({ label, cooking, map, shop, events, currency }: { label: string; cooking: string; map: string; shop: string; events: string; currency: string }) {
  return <div className="top-game-nav">
    <TopMenuTabs navLabel={label} selected="cooking" disabledTabs={["map", "shop", "festival"]} labels={{ map, cooking, shop, festival: events }} tabWidth={126} />
    <span className="coin-display"><SkinImage partId="ui005-r1c0" /><span>{currency}</span></span>
  </div>;
}

export function CookingStepTabs({ label, steps }: { label: string; steps: Array<{ href: string; icon: string; label: string; active?: boolean }> }) {
  return <nav className="cooking-stages" aria-label={label}>{steps.map((step, index) => <GameTab key={step.href} href={step.href} active={step.active ?? false} variant={cookingTabSkin.variants[index] ?? "recipe"}><SkinImage partId={statePart(cookingTabSkin, cookingTabSkin.variants[index] ?? "recipe", step.active ? "selected" : "normal")} /><span><i aria-hidden="true">{step.icon}</i>{step.label}</span></GameTab>)}</nav>;
}

export function DialoguePanel({ name, children }: { name: string; children: ReactNode }) {
  return <div className="dialogue-bubble"><NineSliceFrame role="window.dialogue" scale={0.09} width="100%" className="dialogue-skin"><strong>{name}</strong><p>{children}</p></NineSliceFrame></div>;
}

export function CharacterSidebar({ label, name, portrait, children }: { label: string; name: string; portrait: string; children: ReactNode }) {
  return <aside className="character-panel" aria-label={label}><img src={portrait} alt={name} /><DialoguePanel name={name}>{children}</DialoguePanel></aside>;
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

export function PalettePager({ children }: { children: ReactNode }) {
  return <div className="palette-pager">{children}</div>;
}

export function GameTab({ children, active = false, href, variant = "recipe" }: { children: ReactNode; active?: boolean; href: string; variant?: string }) {
  return <a className={`game-tab-skin ${active ? "stage-active" : ""}`} href={href} aria-current={active ? "step" : undefined} data-variant={variant}>{children}</a>;
}
