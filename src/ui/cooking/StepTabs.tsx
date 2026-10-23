import { Fragment, useRef, type KeyboardEvent, type ReactNode } from "react";

export const STEP_IDS = ["recipe", "cooking", "plating", "tasting"] as const;
export type StepId = (typeof STEP_IDS)[number];

/** Inline icons (CSS-colourable, no bitmap): provisional UI art, not approved as final. */
const STEP_ICON: Readonly<Record<StepId, ReactNode>> = {
  recipe: <><rect x="8" y="4" width="16" height="24" rx="2.5" fill="none" stroke="currentColor" strokeWidth="2.4" /><path d="M12 11h8M12 16h8M12 21h5" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" /></>,
  cooking: <><path d="M5 14h22v4a9 9 0 0 1-9 9h-4a9 9 0 0 1-9-9z" fill="currentColor" /><path d="M10 9c0-2 2-2 2-4M16 9c0-2 2-2 2-4M22 9c0-2 2-2 2-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></>,
  plating: <><path d="M3 15h26a13 11 0 0 1-26 0z" fill="currentColor" /><path d="M10 28h12" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" /></>,
  tasting: <><circle cx="16" cy="9" r="5.5" fill="currentColor" /><path d="M16 14v14" stroke="currentColor" strokeWidth="3" strokeLinecap="round" /></>,
};

export interface StepTabsProps {
  selected: StepId;
  onSelect: (id: StepId) => void;
  label: string;
  labels: Readonly<Record<StepId, string>>;
}

/**
 * Single-row step tabs (recipe / cooking / plating / tasting) on one pale bar with chevrons between: icon + label. The selected tab
 * is the raised tile with the dark label. WAI-ARIA tablist: arrows / Home / End move focus and select.
 */
export function StepTabs({ selected, onSelect, label, labels }: StepTabsProps) {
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
          <Fragment key={id}>
          {index > 0 ? <span className="step-chevron" aria-hidden="true">›</span> : null}
          <button ref={(el) => { refs.current[index] = el; }} type="button" role="tab" className="step-tab" id={`step-tab-${id}`}
            aria-selected={active} tabIndex={active ? 0 : -1} data-step={id} data-state={active ? "selected" : "normal"}
            onKeyDown={(event) => onKeyDown(event, index)} onClick={() => onSelect(id)}>
            <svg className="step-tab-icon" viewBox="0 0 32 32" aria-hidden="true">{STEP_ICON[id]}</svg>
            <span className="step-tab-label">{labels[id]}</span>
          </button>
          </Fragment>
        );
      })}
    </div>
  );
}
