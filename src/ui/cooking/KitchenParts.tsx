import type { ReactNode } from "react";

/**
 * Presentational pieces of the cooking screen that follow the latest mockup. They own no cooking state: every command comes
 * in as a callback, every string as a prop (localization keys are resolved by the caller).
 */

export type ToolIcon = "undo" | "redo" | "auto" | "reset" | "zoom" | "bowl";

const TOOL_ICON: Record<ToolIcon, ReactNode> = {
  undo: <path d="M12 8L5 14l7 6M5 14h14a7 7 0 0 1 0 14h-4" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />,
  redo: <path d="M20 8l7 6-7 6M27 14H13a7 7 0 0 0 0 14h4" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />,
  auto: <path d="M16 3l3 9 9 3-9 3-3 9-3-9-9-3 9-3z" fill="currentColor" />,
  reset: <path d="M25 16a9 9 0 1 1-3-6.7M25 5v6h-6" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />,
  zoom: <><circle cx="14" cy="14" r="8" fill="none" stroke="currentColor" strokeWidth="2.6" /><path d="M20 20l8 8" stroke="currentColor" strokeWidth="3" strokeLinecap="round" /></>,
  bowl: <><path d="M5 14h22a11 9 0 0 1-22 0z" fill="currentColor" /><path d="M9 25h14" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" /></>,
};

/** Round tool button with its label underneath (undo / redo / auto / reset / zoom under the bowl). */
export function ToolButton({ icon, label, disabled, onPress, role }: { icon: ToolIcon; label: string; disabled?: boolean; onPress?: () => void; role?: string }) {
  return (
    <button type="button" className="ks-tool" aria-label={label} disabled={disabled} onClick={onPress} data-role={role}>
      <span className="ks-tool-disc"><svg viewBox="0 0 32 32" width="58%" height="58%" aria-hidden="true">{TOOL_ICON[icon]}</svg></span>
      <span className="ks-tool-label">{label}</span>
    </button>
  );
}

export interface SeasoningChoice {
  id: string;
  name: string;
  description: string;
  imageSrc?: string;
}

/**
 * "調味料を使う": one seasoning at a time with a 0..3 count selector. No weight input anywhere; the caller adapts the count
 * to the cooking rules (see seasoning-count.ts).
 */
export function SeasoningPanel({ title, usesLabel, hint, choices, selectedId, onSelectId, count, countMin, countMax, countLabel, onCount, prevLabel, nextLabel, statusMessage, countDisabled }: {
  title: string; usesLabel: string; hint: string;
  choices: readonly SeasoningChoice[]; selectedId: string; onSelectId: (id: string) => void;
  count: number; countMin: number; countMax: number; countLabel: (n: number) => string; onCount: (n: number) => void;
  prevLabel: string; nextLabel: string;
  statusMessage?: string | undefined; countDisabled?: boolean | undefined;
}) {
  const index = Math.max(0, choices.findIndex((choice) => choice.id === selectedId));
  const current = choices[index];
  const step = (delta: number) => { const next = choices[(index + delta + choices.length) % choices.length]; if (next) onSelectId(next.id); };
  return (
    <section className="ks-seasoning" aria-label={title} data-role="kitchen.seasoning">
      <div className="ks-seasoning-head">
        <h2 className="ks-seasoning-title"><span aria-hidden="true" className="ks-seasoning-icon">⚗</span>{title}</h2>
        <p className="ks-seasoning-hint">{hint}</p>
      </div>
      <div className="ks-seasoning-row">
        <button type="button" className="ks-arrow" aria-label={prevLabel} disabled={choices.length < 2} onClick={() => step(-1)}>‹</button>
        <div className="ks-seasoning-card">
          <span className="ks-seasoning-art">{current?.imageSrc ? <img src={current.imageSrc} alt="" draggable={false} /> : null}</span>
          <span className="ks-seasoning-text"><strong>{current?.name}</strong><small>{current?.description}</small></span>
        </div>
        <div className="ks-seasoning-uses" role="group" aria-label={usesLabel}>
          <span className="ks-seasoning-uses-label">{usesLabel}</span>
          <div className="ks-count-chips">
            {Array.from({ length: Math.max(0, countMax - countMin + 1) }, (_, index) => countMin + index).map((n) => (
              <button key={n} type="button" className="ks-count-chip" disabled={countDisabled} aria-pressed={n === count} data-count={n} aria-label={countLabel(n)} onClick={() => onCount(n)}>{n}</button>
            ))}
          </div>
        </div>
        <button type="button" className="ks-arrow" aria-label={nextLabel} disabled={choices.length < 2} onClick={() => step(1)}>›</button>
      </div>
      {statusMessage ? <p className="ks-seasoning-status" role="status" data-role="kitchen.seasoning-status">{statusMessage}</p> : null}
    </section>
  );
}
