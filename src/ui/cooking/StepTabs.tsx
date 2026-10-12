import { useRef, type KeyboardEvent } from "react";
import { getRole, statePart, type StateSpriteRole } from "../skin/skin-data.js";
import { SkinImage } from "../skin/primitives.js";

export const STEP_IDS = ["recipe", "cooking", "plating", "tasting"] as const;
export type StepId = (typeof STEP_IDS)[number];

/**
 * Which skin variant (data/ui-skin/skin.json, role `tab.cooking`) draws each step. These are PROVISIONAL UI006 images and not
 * approved as final art; replacing them means changing the part ids in skin.json (or this table), never this component.
 */
export const STEP_TAB_VARIANT: Readonly<Record<StepId, string>> = { recipe: "recipe", cooking: "broth", plating: "vessel", tasting: "toppings" };

export interface StepTabsProps {
  selected: StepId;
  onSelect: (id: StepId) => void;
  label: string;
  labels: Readonly<Record<StepId, string>>;
}

/**
 * Flat, single-row step tabs (recipe / cooking / plating / tasting): image + label, no extra frame or shadow. The selected tab
 * differs by image state, a bold label and an underline. WAI-ARIA tablist: arrows / Home / End move focus and select.
 */
export function StepTabs({ selected, onSelect, label, labels }: StepTabsProps) {
  const def = getRole("tab.cooking", "stateSprite") as StateSpriteRole;
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const go = (index: number) => {
    const next = (index + STEP_IDS.length) % STEP_IDS.length;
    onSelect(STEP_IDS[next]!);
    refs.current[next]?.focus();
  };
  const onKeyDown = (event: KeyboardEvent, index: number) => {
    if (event.key === "ArrowRight") { event.preventDefault(); go(index + 1); }
    else if (event.key === "ArrowLeft") { event.preventDefault(); go(index - 1); }
    else if (event.key === "Home") { event.preventDefault(); go(0); }
    else if (event.key === "End") { event.preventDefault(); go(STEP_IDS.length - 1); }
  };
  return (
    <div role="tablist" aria-label={label} className="step-tabs" data-role="step-tabs">
      {STEP_IDS.map((id, index) => {
        const active = id === selected;
        return (
          <button key={id} ref={(el) => { refs.current[index] = el; }} type="button" role="tab" className="step-tab" id={`step-tab-${id}`}
            aria-selected={active} tabIndex={active ? 0 : -1} data-step={id} data-state={active ? "selected" : "normal"}
            onKeyDown={(event) => onKeyDown(event, index)} onClick={() => onSelect(id)}>
            <SkinImage partId={statePart(def, STEP_TAB_VARIANT[id], active ? "selected" : "normal")} />
            <span className="step-tab-label">{labels[id]}</span>
          </button>
        );
      })}
    </div>
  );
}
