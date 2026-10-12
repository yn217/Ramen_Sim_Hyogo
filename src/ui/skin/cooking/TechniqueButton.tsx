import { useEffect, useRef, useState } from "react";
import { SpriteButton } from "../primitives.js";

export interface TechniqueButtonProps {
  /** Technique id passed back to onApply (e.g. "roast"). */
  technique: string;
  /** Already-localised short label. */
  label: string;
  /** button.action variant supplying the artwork. */
  variant?: "taste" | "save" | "confirm" | "explore";
  /** True while the caller is applying; the button is disabled. Duplicate-apply protection stays with the caller too. */
  busy?: boolean;
  disabled?: boolean;
  onApply: (technique: string) => void;
  width?: number;
}

/**
 * Single-press technique button: one click calls onApply once. It disables itself while the press is in flight
 * (until `busy` falls back to false, or a short fallback timer) so rapid clicks cannot double-apply.
 */
export function TechniqueButton({ technique, label, variant = "confirm", busy = false, disabled = false, onApply, width = 220 }: TechniqueButtonProps) {
  const [pending, setPending] = useState(false);
  const guard = useRef(false);
  const wasBusy = useRef(false);
  useEffect(() => {
    if (wasBusy.current && !busy) { guard.current = false; setPending(false); }
    wasBusy.current = busy;
  }, [busy]);
  useEffect(() => {
    if (!pending) return undefined;
    const timer = setTimeout(() => { if (!wasBusy.current) { guard.current = false; setPending(false); } }, 350);
    return () => clearTimeout(timer);
  }, [pending]);
  const press = () => {
    if (guard.current || busy || disabled) return;
    guard.current = true;
    setPending(true);
    onApply(technique);
  };
  return <SpriteButton role="button.action" variant={variant} width={width} label={label} ariaLabel={label} disabled={busy || disabled || pending} onPress={press} className="skin-technique-button" />;
}
