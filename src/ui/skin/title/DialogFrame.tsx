import { useEffect, useRef, type ReactNode } from "react";
import { SkinImage, designWidth, rectStyle } from "../primitives.js";
import { getRole, type FixedLayoutRole, type Rect } from "../skin-data.js";

const FOCUSABLE = 'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

export interface DialogFrameProps {
  /** id of the title element, used as the accessible name. */
  titleId: string;
  title: ReactNode;
  body: ReactNode;
  /** Left = red = cancel / destructive. */
  leftLabel: string;
  /** Right = teal = confirm. */
  rightLabel: string;
  onLeft: () => void;
  onRight: () => void;
  /** Esc handler. Defaults to onLeft. */
  onEscape?: () => void;
  /** Design-pixel width at 1920x1080. */
  width?: number;
}

/**
 * Modal built on role "window.confirmDialog" (UI019). The art is cropped to its crop rect; title/body/buttons are
 * React text and real <button>s placed over the image regions. Traps focus, closes on Esc, restores focus on unmount.
 */
export function DialogFrame({ titleId, title, body, leftLabel, rightLabel, onLeft, onRight, onEscape, width = 900 }: DialogFrameProps) {
  const def = getRole("window.confirmDialog", "fixedLayout") as FixedLayoutRole;
  const crop: Rect = def.crop ?? { x: 0, y: 0, w: def.size[0], h: def.size[1] };
  const ref = useRef<HTMLDivElement>(null);
  const region = (name: string): Rect => {
    const r = def.regions[name];
    const rect = Array.isArray(r) ? r[0]! : r!;
    return { x: rect.x - crop.x, y: rect.y - crop.y, w: rect.w, h: rect.h };
  };
  const cropSize: [number, number] = [crop.w, crop.h];

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    const target = ref.current?.querySelector<HTMLElement>("[data-autofocus]") ?? ref.current?.querySelector<HTMLElement>(FOCUSABLE);
    target?.focus();
    return () => previous?.focus?.();
  }, []);

  const onKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "Escape") { event.stopPropagation(); (onEscape ?? onLeft)(); return; }
    if (event.key !== "Tab") return;
    const items = Array.from(ref.current?.querySelectorAll<HTMLElement>(FOCUSABLE) ?? []);
    if (items.length === 0) return;
    const firstEl = items[0]!, lastEl = items[items.length - 1]!;
    if (event.shiftKey && document.activeElement === firstEl) { event.preventDefault(); lastEl.focus(); }
    else if (!event.shiftKey && document.activeElement === lastEl) { event.preventDefault(); firstEl.focus(); }
  };

  return (
    <div className="title-modal-backdrop" onKeyDown={onKeyDown}>
      <div ref={ref} className="title-dialog" role="dialog" aria-modal="true" aria-labelledby={titleId} style={{ width: designWidth(width), aspectRatio: `${crop.w} / ${crop.h}` }}>
        <div className="title-dialog-art"><SkinImage partId={def.part} /></div>
        <h2 id={titleId} className="title-dialog-title" style={rectStyle(region("title"), cropSize)}>{title}</h2>
        <div className="title-dialog-body" style={rectStyle(region("body"), cropSize)}>{body}</div>
        <button type="button" className="title-dialog-btn" data-side="left" style={rectStyle(region("buttonLeft"), cropSize)} onClick={onLeft}>{leftLabel}</button>
        <button type="button" className="title-dialog-btn" data-side="right" data-autofocus style={rectStyle(region("buttonRight"), cropSize)} onClick={onRight}>{rightLabel}</button>
      </div>
    </div>
  );
}
