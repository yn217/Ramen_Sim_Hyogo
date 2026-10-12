import { NineSliceFrame } from "../primitives.js";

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
 * Chips reuse the UI002 name-plate 9-slice with React text; the selected chip gets a gold outline, not new art.
 * Replace the frame with the real chip parts when the originals exist.
 */
export function CategoryChips({ selected, onSelect, labels, ids = CATEGORY_IDS, disabledIds = [], ariaLabel = "category", chipWidth = 92, labelScale = 0.16 }: CategoryChipsProps) {
  return (
    <div role="tablist" aria-label={ariaLabel} data-standin="category-chip" style={{ display: "flex", flexWrap: "wrap", gap: `calc(var(--u) * 4)` }}>
      {ids.map((id) => {
        const active = id === selected;
        const disabled = disabledIds.includes(id);
        return (
          <button key={id} type="button" role="tab" aria-selected={active} aria-disabled={disabled || undefined} disabled={disabled} onClick={() => onSelect(id)}
            style={{ padding: 0, border: 0, background: "none", cursor: disabled ? "not-allowed" : "pointer", opacity: disabled ? 0.55 : 1, borderRadius: `calc(var(--u) * 10)`, outline: active ? "calc(var(--u) * 3) solid #e8b64a" : "none", filter: active ? "none" : "saturate(0.7) brightness(0.92)" }}>
            <NineSliceFrame role="window.namePlate" scale={0.09} width={chipWidth} height={chipWidth * 0.42}>
              <span style={{ display: "flex", alignItems: "center", justifyContent: "center", height: "100%", fontWeight: 700, fontSize: `calc(var(--u) * ${chipWidth * labelScale})`, whiteSpace: "pre-line", lineHeight: 1.05, textAlign: "center" }}>{labels[id]}</span>
            </NineSliceFrame>
          </button>
        );
      })}
    </div>
  );
}
