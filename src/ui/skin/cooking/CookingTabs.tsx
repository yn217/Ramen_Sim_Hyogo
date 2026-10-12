import { useRef, type KeyboardEvent } from "react";
import { getRole, statePart, type StateSpriteRole } from "../skin-data.js";
import { SkinImage, designWidth } from "../primitives.js";
import type { TFn } from "./strings.js";

export const COOKING_TAB_IDS = ["recipe", "broth", "vessel", "toppings"] as const;
export type CookingTabId = (typeof COOKING_TAB_IDS)[number];

export interface CookingTabsProps {
  selected: CookingTabId;
  onSelect: (id: CookingTabId) => void;
  t: TFn;
  /** Design-pixel width of one tab at 1920x1080. */
  tabWidth?: number;
}

/** WAI-ARIA tablist with automatic activation: arrows / Home / End move focus and select. */
export function CookingTabs({ selected, onSelect, t, tabWidth = 150 }: CookingTabsProps) {
  const def = getRole("tab.cooking", "stateSprite") as StateSpriteRole;
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const go = (index: number) => {
    const next = (index + COOKING_TAB_IDS.length) % COOKING_TAB_IDS.length;
    onSelect(COOKING_TAB_IDS[next]!);
    refs.current[next]?.focus();
  };
  const onKeyDown = (event: KeyboardEvent, index: number) => {
    if (event.key === "ArrowRight") { event.preventDefault(); go(index + 1); }
    else if (event.key === "ArrowLeft") { event.preventDefault(); go(index - 1); }
    else if (event.key === "Home") { event.preventDefault(); go(0); }
    else if (event.key === "End") { event.preventDefault(); go(COOKING_TAB_IDS.length - 1); }
  };
  return (
    <div role="tablist" aria-label={t("cooking.tabs.label")} className="skin-cooking-tabs" style={{ display: "flex", gap: designWidth(tabWidth * 0.04) }}>
      {COOKING_TAB_IDS.map((id, index) => {
        const active = id === selected;
        return (
          <button
            key={id}
            ref={(el) => { refs.current[index] = el; }}
            type="button"
            role="tab"
            id={`cooking-tab-${id}`}
            aria-selected={active}
            aria-controls={`cooking-panel-${id}`}
            tabIndex={active ? 0 : -1}
            data-state={active ? "selected" : "normal"}
            style={{ width: designWidth(tabWidth), padding: 0, border: 0, background: "none", cursor: "pointer", color: "var(--skin-text-light)" }}
            onKeyDown={(event) => onKeyDown(event, index)}
            onClick={() => onSelect(id)}
          >
            <SkinImage partId={statePart(def, id, active ? "selected" : "normal")} />
            <span style={{ display: "block", fontWeight: 700, fontSize: `calc(var(--u) * ${Math.max(14, tabWidth * 0.11)})`, textShadow: "0 1px 2px rgba(60,10,0,.8)" }}>{t(`cooking.tab.${id}`)}</span>
          </button>
        );
      })}
    </div>
  );
}
