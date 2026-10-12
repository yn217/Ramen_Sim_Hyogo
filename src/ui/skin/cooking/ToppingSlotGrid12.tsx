import { useRef, useState, type KeyboardEvent } from "react";
import { getRole, statePart, type StateSpriteRole } from "../skin-data.js";
import { SkinImage, designWidth, rectStyle } from "../primitives.js";
import { getSlotGridDestination } from "../../cooking/slot-grid-navigation.js";
import type { TFn } from "./strings.js";

export const TOPPING_SLOT_COUNT = 12;
const COLUMNS = 6;

export interface ToppingSlotView {
  /** Ingredient id, or undefined for an empty slot. */
  id?: string;
  imageSrc?: string;
  /** Localised ingredient name (accessible name only). */
  name?: string;
  disabled?: boolean;
}

export interface ToppingSlotGridProps {
  /** At most 12 entries; the grid always renders exactly 12 slots (missing ones are empty). */
  slots: readonly (ToppingSlotView | undefined)[];
  selectedIndex?: number | null;
  onSelect?: (index: number) => void;
  t: TFn;
  /** Design-pixel width of one slot at 1920x1080. */
  slotWidth?: number;
}

export function ToppingSlotGrid12({ slots, selectedIndex = null, onSelect, t, slotWidth = 110 }: ToppingSlotGridProps) {
  const def = getRole("slot.topping", "stateSprite") as StateSpriteRole;
  const [focusIndex, setFocusIndex] = useState(selectedIndex ?? 0);
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const move = (to: number | null) => {
    if (to === null) return;
    setFocusIndex(to);
    refs.current[to]?.focus();
  };
  const onKeyDown = (event: KeyboardEvent, index: number) => {
    if (event.key === "Home") { event.preventDefault(); move(0); return; }
    if (event.key === "End") { event.preventDefault(); move(TOPPING_SLOT_COUNT - 1); return; }
    const to = getSlotGridDestination(index, event.key, TOPPING_SLOT_COUNT, COLUMNS);
    if (to !== null) { event.preventDefault(); move(to); }
  };
  return (
    <div role="group" aria-label={t("cooking.toppings.label")} className="skin-slot-grid" style={{ display: "grid", gridTemplateColumns: `repeat(${COLUMNS}, ${designWidth(slotWidth)})`, gap: designWidth(slotWidth * 0.06) }}>
      {Array.from({ length: TOPPING_SLOT_COUNT }, (_, index) => {
        const slot = slots[index];
        const disabled = !!slot?.disabled;
        const selected = !disabled && selectedIndex === index;
        const state = disabled ? "disabled" : selected ? "selected" : "empty";
        const status = disabled ? t("cooking.toppings.disabled") : slot?.id ? (slot.name ?? slot.id) : t("cooking.toppings.empty");
        return (
          <button
            key={index}
            ref={(el) => { refs.current[index] = el; }}
            type="button"
            className={`slot-tile skin-slot ${slot?.id ? "occupied" : "empty"} ${selected ? "selected" : ""}`}
            style={{ position: "relative", padding: 0, border: 0, background: "none", cursor: disabled ? "not-allowed" : "pointer" }}
            tabIndex={index === focusIndex ? 0 : -1}
            aria-disabled={disabled ? true : undefined}
            aria-pressed={disabled ? undefined : selected}
            aria-label={`${t("cooking.toppings.slot")} ${index + 1}: ${status}`}
            data-slot-index={index}
            data-state={state}
            onFocus={() => setFocusIndex(index)}
            onKeyDown={(event) => onKeyDown(event, index)}
            onClick={() => { if (!disabled) onSelect?.(index); }}
          >
            <SkinImage partId={statePart(def, "slot", state)} />
            {slot?.imageSrc && def.content ? (
              <span style={{ ...rectStyle(def.content, def.size), display: "flex", alignItems: "center", justifyContent: "center", pointerEvents: "none", opacity: disabled ? 0.4 : 1 }}>
                <img src={slot.imageSrc} alt="" draggable={false} style={{ maxWidth: "100%", maxHeight: "100%", objectFit: "contain" }} />
              </span>
            ) : null}
            <span className="skin-slot-label" aria-hidden="true">{slot?.name ?? "+"}</span>
          </button>
        );
      })}
    </div>
  );
}
