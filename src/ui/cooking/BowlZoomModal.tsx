import { useEffect, useRef, type ReactNode } from "react";
import { useDialogFocus } from "../shared/useDialogFocus.js";

export const ZOOM_LEVELS = [100, 125, 150] as const;
export type ZoomLevel = (typeof ZOOM_LEVELS)[number];

export interface BowlZoomModalProps {
  title: string;
  closeLabel: string;
  zoomLabel: string;
  zoom: ZoomLevel;
  onZoom: (zoom: ZoomLevel) => void;
  onClose: () => void;
  children: ReactNode;
}

/**
 * View-only enlarged bowl. It hosts whatever the caller renders (the same Pixi dish component, with no-op edit handlers) and
 * never touches the recipe. Closes on the backdrop, the close button or Esc; the canvas ignores pointers so nothing can be dragged.
 */
export function BowlZoomModal({ title, closeLabel, zoomLabel, zoom, onZoom, onClose, children }: BowlZoomModalProps) {
  const closeRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  // Esc, Tab wrap and focus return (shared contract); initial focus on Close.
  useDialogFocus(dialogRef, onClose);
  useEffect(() => { closeRef.current?.focus(); }, []);
  return (
    <div className="zoom-backdrop" data-role="bowl-zoom-backdrop" onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <div ref={dialogRef} className="zoom-dialog mock-frame mock-panel" role="dialog" aria-modal="true" aria-label={title} data-role="bowl-zoom">
        <header className="zoom-header">
          <strong>{title}</strong>
          <div role="group" aria-label={zoomLabel} className="zoom-levels">
            {ZOOM_LEVELS.map((level) => <button key={level} type="button" className="secondary-button" aria-pressed={zoom === level} onClick={() => onZoom(level)}>{level}%</button>)}
          </div>
          <button ref={closeRef} type="button" className="secondary-button zoom-close" onClick={onClose}>{closeLabel}</button>
        </header>
        <div className="zoom-body"><div className="zoom-stage" style={{ ["--zoom" as string]: zoom / 100 }} data-zoom={zoom}>{children}</div></div>
      </div>
    </div>
  );
}
