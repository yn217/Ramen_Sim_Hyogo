
export const CATEGORY_IDS = ["all", "tare", "aroma", "noodle", "topping"] as const;
export type CategoryId = (typeof CATEGORY_IDS)[number];

export interface CategoryChipsProps {
  selected: string;
  onSelect: (id: string) => void;
  /** Localised label per category. */
  labels: Readonly<Record<string, string>>;
  /** Category ids in display order (defaults to the five preview categories). */
  ids?: readonly string[];
  /** Ids that cannot be selected (no data / command yet); they are drawn dimmed and announced as disabled. */
  disabledIds?: readonly string[];
  /** Accessible name of the tablist. */
  ariaLabel?: string;
  /** Design-pixel width of one chip at 1920x1080. */
  chipWidth?: number;
  /** Label font size as a fraction of the chip width (default 0.16). */
  labelScale?: number;
}

/**
 * STAND-IN (TODO(asset)): the dedicated category-chip art (すべて/タレ/香味油/麺/具材) is not registered.
 * Chips are flat mockup-style pills (CSS, no image) with React text; the selected chip is filled gold.
 * Replace the frame with the real chip parts when the originals exist.
 */
export function CategoryChips({ selected, onSelect, labels, ids = CATEGORY_IDS, disabledIds = [], ariaLabel = "category", chipWidth = 92, labelScale = 0.16 }: CategoryChipsProps) {
  return (
    <div role="tablist" aria-label={ariaLabel} data-standin="category-chip" onKeyDown={(event) => {
      // Roving tabs: arrows / Home / End move between enabled chips (one Tab stop for the whole list).
      const enabled = ids.filter((id) => !disabledIds.includes(id));
      if (enabled.length === 0) return;
      const at = Math.max(0, enabled.indexOf(selected));
      const next = event.key === "ArrowRight" || event.key === "ArrowDown" ? enabled[(at + 1) % enabled.length]
        : event.key === "ArrowLeft" || event.key === "ArrowUp" ? enabled[(at - 1 + enabled.length) % enabled.length]
        : event.key === "Home" ? enabled[0] : event.key === "End" ? enabled[enabled.length - 1] : undefined;
      if (next === undefined) return;
      event.preventDefault();
      onSelect(next);
      (event.currentTarget.querySelector(`[data-chip="${next}"]`) as HTMLElement | null)?.focus();
    }} style={{ display: "flex", flexWrap: "wrap", gap: `calc(var(--u) * 4)` }}>
      {ids.map((id) => {
        const active = id === selected;
        const disabled = disabledIds.includes(id);
        return (
          <button key={id} type="button" role="tab" data-chip={id} tabIndex={active ? 0 : -1} aria-selected={active} aria-disabled={disabled || undefined} disabled={disabled} onClick={() => onSelect(id)}
            style={{ padding: 0, border: 0, background: "none", cursor: disabled ? "not-allowed" : "pointer", opacity: disabled ? 0.55 : 1, borderRadius: `calc(var(--u) * 10)` }}>
            <span style={{ display: "flex", alignItems: "center", justifyContent: "center", boxSizing: "border-box", width: `calc(var(--u) * ${chipWidth})`, height: `calc(var(--u) * ${chipWidth * 0.42})`, borderRadius: `calc(var(--u) * 999)`, border: `calc(var(--u) * 3) solid ${active ? "#b8741f" : "#8a5a2d"}`, background: active ? "#f2c466" : "#f6ead0", color: active ? "#4a2808" : "#5a3416", fontWeight: 700, fontSize: `calc(var(--u) * ${chipWidth * labelScale})`, whiteSpace: "pre-line", lineHeight: 1.05, textAlign: "center" }}>{labels[id]}</span>
          </button>
        );
      })}
    </div>
  );
}
