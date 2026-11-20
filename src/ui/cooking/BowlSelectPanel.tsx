import { useEffect, useRef } from "react";
import { useDialogFocus } from "../shared/useDialogFocus.js";
import type { BowlOption } from "./bowl-registry.js";

export interface BowlSelectPanelProps {
  title: string;
  closeLabel: string;
  preparingLabel: string;
  currentLabel: string;
  options: readonly BowlOption[];
  name: (nameKey: string) => string;
  previewUrl: (assetId: string, file: string) => string | undefined;
  onSelect: (option: BowlOption) => void;
  onClose: () => void;
}

/** Registered bowls with names and previews. Unsupported bowls are shown but cannot be chosen. */
export function BowlSelectPanel({ title, closeLabel, preparingLabel, currentLabel, options, name, previewUrl, onSelect, onClose }: BowlSelectPanelProps) {
  const closeRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  // Esc, Tab wrap and focus return (shared contract); initial focus on Close.
  useDialogFocus(dialogRef, onClose);
  useEffect(() => { closeRef.current?.focus(); }, []);
  return (
    <div className="zoom-backdrop" data-role="bowl-select-backdrop" onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <div ref={dialogRef} className="zoom-dialog bowl-select mock-frame mock-panel" role="dialog" aria-modal="true" aria-label={title} data-role="bowl-select">
        <header className="zoom-header"><strong>{title}</strong><button ref={closeRef} type="button" className="secondary-button zoom-close" onClick={onClose}>{closeLabel}</button></header>
        <ul className="bowl-grid">
          {options.map((option) => {
            const url = previewUrl(option.entry.assetId, option.entry.preview);
            return (
              <li key={option.entry.assetId}>
                <button type="button" className={`bowl-card${option.current ? " current" : ""}`} data-bowl={option.entry.assetId} data-supported={option.supported} aria-disabled={!option.supported} aria-pressed={option.current}
                  disabled={!option.supported} onClick={() => onSelect(option)}>
                  <span className="bowl-preview">{url ? <img src={url} alt="" loading="lazy" /> : null}</span>
                  <strong>{name(option.entry.nameKey)}</strong>
                  <small>{option.current ? currentLabel : option.supported ? "" : preparingLabel}</small>
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
