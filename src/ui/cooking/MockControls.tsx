import "../fx/gauge-fx.css";
import { useEffect, useLayoutEffect, useRef, useState, type MouseEvent, type ReactNode } from "react";

const INTEGER_TEXT = /^-?\d+$/;
const COUNT_MS = 450;
const RIPPLE_MS = 650;

/** True when the user prefers reduced motion, or the element sits inside a reduced-motion subtree. */
function prefersReducedMotion(el: Element | null): boolean {
  if (el?.closest('[data-reduced-motion="true"]')) return true;
  return typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/**
 * Mockup-style controls drawn with CSS (no bitmap, no baked text): action buttons, flat status gauges and ingredient cards. Provisional, not approved as final art; labels come from localization via props.
 */
export function MockActionButton({ tone, label, ariaLabel, disabled, disabledReason, onPress, className = "" }: { tone: "taste" | "save" | "sale"; label: string; ariaLabel?: string; disabled?: boolean; /** Why the button is unavailable (tooltip and description); shown only while disabled. */ disabledReason?: string; onPress?: () => void; className?: string }) {
  const [ripples, setRipples] = useState<{ id: number; x: number; y: number }[]>([]);
  const nextRippleId = useRef(0);
  const rippleTimers = useRef<number[]>([]);

  useEffect(() => () => { rippleTimers.current.forEach((timer) => window.clearTimeout(timer)); rippleTimers.current = []; }, []);

  const handleClick = (event: MouseEvent<HTMLButtonElement>) => {
    if (!disabled && !prefersReducedMotion(event.currentTarget)) {
      const rect = event.currentTarget.getBoundingClientRect();
      // Keyboard clicks (detail 0) have no pointer position: ripple from the centre.
      const x = event.detail === 0 ? rect.width / 2 : event.clientX - rect.left;
      const y = event.detail === 0 ? rect.height / 2 : event.clientY - rect.top;
      nextRippleId.current += 1;
      const id = nextRippleId.current;
      setRipples((current) => [...current, { id, x, y }]);
      const timer = window.setTimeout(() => {
        setRipples((current) => current.filter((ripple) => ripple.id !== id));
        rippleTimers.current = rippleTimers.current.filter((item) => item !== timer);
      }, RIPPLE_MS);
      rippleTimers.current.push(timer);
    }
    onPress?.();
  };

  return <button type="button" className={`mock-action mock-action-${tone} ${className}`} aria-label={ariaLabel ?? label} disabled={disabled} title={disabled ? disabledReason : undefined} data-disabled-reason={disabled && disabledReason ? "true" : undefined} onClick={handleClick}>{label}{ripples.map((ripple) => <span key={ripple.id} className="mock-ripple" aria-hidden="true" style={{ left: ripple.x, top: ripple.y }} />)}</button>;
}

export function FlatGauge({ label, value, valueText, tone }: { label: string; value: number; valueText: string; tone: "red" | "amber" | "blue" | "purple" | "green" }) {
  const pct = Math.round(Math.min(1, Math.max(0, value)) * 100);
  const rootRef = useRef<HTMLDivElement>(null);
  const last = useRef<{ value: number; text: string } | null>(null);
  // Intermediate count-up text; null means show valueText exactly.
  const [counting, setCounting] = useState<string | null>(null);

  useLayoutEffect(() => {
    const prev = last.current;
    last.current = { value, text: valueText };
    // No animation on first render.
    if (prev === null || (prev.value === value && prev.text === valueText)) return undefined;
    const el = rootRef.current;
    if (!el || prefersReducedMotion(el)) {
      setCounting(null);
      return undefined;
    }

    const direction: "up" | "down" | null = value > prev.value ? "up" : value < prev.value ? "down" : null;
    if (direction) {
      // Restart the CSS sheen and marker animations (remove, reflow, re-add).
      el.removeAttribute("data-change");
      void el.offsetWidth;
      el.setAttribute("data-change", direction);
    }

    if (!INTEGER_TEXT.test(prev.text) || !INTEGER_TEXT.test(valueText)) {
      setCounting(null);
      return undefined;
    }
    const from = Number(prev.text);
    const to = Number(valueText);
    if (from === to) {
      setCounting(null);
      return undefined;
    }

    setCounting(String(from));
    const start = performance.now();
    let frame = 0;
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / COUNT_MS);
      if (t >= 1) {
        setCounting(null);
        return;
      }
      const eased = 1 - Math.pow(1 - t, 3);
      setCounting(String(Math.round(from + (to - from) * eased)));
      frame = window.requestAnimationFrame(tick);
    };
    frame = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(frame);
  }, [value, valueText]);

  return (
    <div ref={rootRef} className="flat-gauge" role="meter" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-valuetext={valueText} data-tone={tone}>
      <span className="flat-gauge-label">{label}</span>
      <span className="flat-gauge-track"><span className="flat-gauge-fill" style={{ width: `${pct}%` }} /></span>
      <span className="flat-gauge-value">{counting ?? valueText}</span>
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
