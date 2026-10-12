import type { ReactNode } from "react";
import { skin } from "../skin-data.js";
import { SkinImage, designWidth, rectStyle } from "../primitives.js";

// ui016-r0c0: parchment tooltip with a downward pointer (890x397). Parchment area measured on the sheet.
const PART = "ui016-r0c0";
const SIZE = skin.parts[PART]!.size;
const CONTENT = { x: 60, y: 80, w: 770, h: 190 };

export interface TooltipProps {
  /** Already-translated text (callers pass t(key)). */
  title?: string;
  children?: ReactNode;
  /** Design-pixel width at 1920x1080. */
  width?: number;
  className?: string;
}

export function Tooltip({ title, children, width = 360, className }: TooltipProps) {
  return (
    <div className={`skin-tooltip ${className ?? ""}`} role="tooltip" data-role="tooltip" style={{ position: "relative", width: designWidth(width), pointerEvents: "none" }}>
      <SkinImage partId={PART} />
      <div className="skin-tooltip-text" style={{ ...rectStyle(CONTENT, SIZE), display: "flex", flexDirection: "column", justifyContent: "center", overflow: "hidden", color: "var(--skin-text)", fontSize: `calc(var(--u) * ${width * 0.052})`, lineHeight: 1.35 }}>
        {title ? <strong>{title}</strong> : null}
        <span>{children}</span>
      </div>
    </div>
  );
}
