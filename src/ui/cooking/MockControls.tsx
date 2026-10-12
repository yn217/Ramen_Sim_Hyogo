import { useRef, type ReactNode } from "react";

/**
 * Mockup-style controls drawn with CSS and inline SVG (no bitmap, no baked text): round preview buttons, action buttons and
 * flat status gauges. Provisional, not approved as final art; labels come from localization via props.
 */
export type RoundIcon = "swapVessel" | "sparkle" | "refresh" | "inspect";

const ICON_PATH: Record<RoundIcon, ReactNode> = {
  swapVessel: <><path d="M6 14h20a10 8 0 0 1-20 0z" fill="currentColor" /><path d="M8 7l-4 4 4 4M24 7l4 4-4 4" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></>,
  sparkle: <path d="M16 3l3 9 9 3-9 3-3 9-3-9-9-3 9-3z" fill="currentColor" />,
  refresh: <path d="M25 16a9 9 0 1 1-3-6.7M25 5v6h-6" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />,
  inspect: <><circle cx="14" cy="14" r="8" fill="none" stroke="currentColor" strokeWidth="2.6" /><path d="M20 20l8 8" stroke="currentColor" strokeWidth="3" strokeLinecap="round" /></>,
};

export function MockRoundButton({ icon, ariaLabel, disabled, onPress }: { icon: RoundIcon; ariaLabel: string; disabled?: boolean; onPress?: () => void }) {
  return (
    <button type="button" className="mock-round" aria-label={ariaLabel} title={ariaLabel} disabled={disabled} onClick={onPress}>
      <svg viewBox="0 0 32 32" width="60%" height="60%" aria-hidden="true">{ICON_PATH[icon]}</svg>
    </button>
  );
}

export function MockActionButton({ tone, label, ariaLabel, disabled, onPress, className = "" }: { tone: "taste" | "save" | "sale"; label: string; ariaLabel?: string; disabled?: boolean; onPress?: () => void; className?: string }) {
  return <button type="button" className={`mock-action mock-action-${tone} ${className}`} aria-label={ariaLabel ?? label} disabled={disabled} onClick={onPress}>{label}</button>;
}

export function FlatGauge({ label, value, valueText, tone }: { label: string; value: number; valueText: string; tone: "red" | "amber" | "blue" | "purple" | "green" }) {
  const pct = Math.round(Math.min(1, Math.max(0, value)) * 100);
  return (
    <div className="flat-gauge" role="meter" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-valuetext={valueText} data-tone={tone}>
      <span className="flat-gauge-label">{label}</span>
      <span className="flat-gauge-track"><span className="flat-gauge-fill" style={{ width: `${pct}%` }} /></span>
      <span className="flat-gauge-value">{valueText}</span>
    </div>
  );
}

/** Flat mockup-style ingredient card (CSS only). Same behaviour and attributes as the skin card: select, drag source, locked. */
export function MockIngredientCard({ id, name, imageSrc, selected, locked, onSelect, lockedLabel, amount, draggable = false }: { id: string; name: string; imageSrc?: string; selected?: boolean; locked?: boolean; onSelect?: (id: string) => void; lockedLabel: string; amount?: string; draggable?: boolean }) {
  const dragged = useRef(false);
  return (
    <button type="button" className={`ingredient-card mock-card${locked ? " is-locked" : ""}`} disabled={locked} aria-disabled={locked ? true : undefined} aria-pressed={locked ? undefined : !!selected}
      aria-label={locked ? `${name} (${lockedLabel})` : name} data-state={locked ? "locked" : selected ? "selected" : "normal"} data-ingredient-id={id} draggable={draggable && !locked}
      onDragStart={(event) => {
        if (locked || !draggable) { event.preventDefault(); return; }
        dragged.current = true;
        event.dataTransfer.setData("application/x-ramen-ingredient", id);
        event.dataTransfer.effectAllowed = "copy";
      }}
      onDragEnd={() => { window.setTimeout(() => { dragged.current = false; }, 0); }}
      onClick={() => { if (dragged.current) { dragged.current = false; return; } if (!locked) onSelect?.(id); }}>
      <span className="mock-card-image">{imageSrc ? <img src={imageSrc} alt="" draggable={false} /> : <span data-missing-ingredient-image={id}>{name}</span>}</span>
      <span className="mock-card-name">{locked ? lockedLabel : name}</span>
      {amount ? <small className="mock-card-stock">{amount}</small> : null}
    </button>
  );
}
