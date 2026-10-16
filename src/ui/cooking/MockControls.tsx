import { useRef, type ReactNode } from "react";

/**
 * Mockup-style controls drawn with CSS (no bitmap, no baked text): action buttons, flat status gauges and ingredient cards. Provisional, not approved as final art; labels come from localization via props.
 */
export function MockActionButton({ tone, label, ariaLabel, disabled, disabledReason, onPress, className = "" }: { tone: "taste" | "save" | "sale"; label: string; ariaLabel?: string; disabled?: boolean; /** Why the button is unavailable (tooltip and description); shown only while disabled. */ disabledReason?: string; onPress?: () => void; className?: string }) {
  return <button type="button" className={`mock-action mock-action-${tone} ${className}`} aria-label={ariaLabel ?? label} disabled={disabled} title={disabled ? disabledReason : undefined} data-disabled-reason={disabled && disabledReason ? "true" : undefined} onClick={onPress}>{label}</button>;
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
