import { NineSliceFrame } from "../primitives.js";

export const CATEGORY_IDS = ["all", "tare", "aroma", "noodle", "topping"] as const;
export type CategoryId = (typeof CATEGORY_IDS)[number];

export interface CategoryChipsProps {
  selected: CategoryId;
  onSelect: (id: CategoryId) => void;
  /** Localised label per category. */
  labels: Record<CategoryId, string>;
  /** Design-pixel width of one chip at 1920x1080. */
  chipWidth?: number;
}

/**
 * STAND-IN (TODO(asset)): the dedicated category-chip art (すべて/タレ/香味油/麺/具材) is not registered.
 * Chips reuse the UI002 name-plate 9-slice with React text; the selected chip gets a gold outline, not new art.
 * Replace the frame with the real chip parts when the originals exist.
 */
export function CategoryChips({ selected, onSelect, labels, chipWidth = 92 }: CategoryChipsProps) {
  return (
    <div role="tablist" aria-label="category" data-standin="category-chip" style={{ display: "flex", gap: `calc(var(--u) * 4)` }}>
      {CATEGORY_IDS.map((id) => {
        const active = id === selected;
        return (
          <button key={id} type="button" role="tab" aria-selected={active} onClick={() => onSelect(id)}
            style={{ padding: 0, border: 0, background: "none", cursor: "pointer", borderRadius: `calc(var(--u) * 10)`, outline: active ? "calc(var(--u) * 3) solid #e8b64a" : "none", filter: active ? "none" : "saturate(0.7) brightness(0.92)" }}>
            <NineSliceFrame role="window.namePlate" scale={0.09} width={chipWidth} height={chipWidth * 0.42}>
              <span style={{ display: "flex", alignItems: "center", justifyContent: "center", height: "100%", fontWeight: 700, fontSize: `calc(var(--u) * ${chipWidth * 0.16})`, whiteSpace: "nowrap" }}>{labels[id]}</span>
            </NineSliceFrame>
          </button>
        );
      })}
    </div>
  );
}
