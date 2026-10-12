import { useEffect, useRef } from "react";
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
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") { event.stopPropagation(); onClose(); } };
    window.addEventListener("keydown", onKey, true);
    return () => { window.removeEventListener("keydown", onKey, true); opener?.focus?.(); };
  }, [onClose]);
  return (
    <div className="zoom-backdrop" data-role="bowl-select-backdrop" onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <div className="zoom-dialog bowl-select mock-frame mock-panel" role="dialog" aria-modal="true" aria-label={title} data-role="bowl-select">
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
