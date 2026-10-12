import type { CSSProperties } from "react";
import { getRole, partUrl } from "../skin-data.js";
import { SkinImage, designWidth, rectStyle } from "../primitives.js";
import type { HudTranslate } from "./strings.js";

export type GaugeColor = "red" | "blue" | "green" | "amber" | "purple";

/**
 * Slices (part pixels) measured on the UI009 sheet, identical across the five colours:
 *  - window: the inner bar opening (x range; y derives from the variant's barTop/barBottom)
 *  - track: a clean stretch of the dark, unfilled track
 *  - fill: a clean stretch of the lit fill (gloss rows preserved vertically)
 *  - cap: the rounded leading edge of the fill
 */
export const GAUGE_SLICES = {
  window: { x0: 464, x1: 1086, yTopInset: 16, yBottomInset: 5 },
  track: { x0: 975, x1: 1080 },
  fill: { x0: 500, x1: 890 },
  cap: { x0: 890, x1: 965 },
} as const;

const clamp01 = (v: number): number => (Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : 0);

/** Background that shows source rectangle [x0,x1]x[y0,y1] of a part stretched over the whole element. */
function sliceBackground(url: string | undefined, size: [number, number], x0: number, x1: number, y0: number, y1: number): CSSProperties {
  const sw = x1 - x0;
  const sh = y1 - y0;
  return {
    backgroundImage: url ? `url(${url})` : undefined,
    backgroundRepeat: "no-repeat",
    backgroundSize: `${(size[0] / sw) * 100}% ${(size[1] / sh) * 100}%`,
    backgroundPosition: `${(x0 / (size[0] - sw)) * 100}% ${(y0 / (size[1] - sh)) * 100}%`,
  };
}

export interface StatusGaugeProps {
  color: GaugeColor;
  /** 0..1 */
  value: number;
  /** Localization key of the label drawn on the parchment tag. */
  labelKey: string;
  t: HudTranslate;
  /** Design-pixel width at 1920x1080. */
  width?: number;
  /** Text shown over the bar; defaults to the percentage. */
  valueText?: string;
  className?: string;
}

export function StatusGauge({ color, value, labelKey, t, width = 420, valueText, className }: StatusGaugeProps) {
  const variant = getRole("gauge.status", "gauge").variants[color];
  if (!variant) throw new Error(`ui_skin_gauge_color_missing:${color}`);
  const v = clamp01(value);
  const size = variant.size;
  const url = partUrl(variant.part);
  const w = GAUGE_SLICES.window;
  const y0 = variant.barTop + w.yTopInset;
  const y1 = variant.barBottom - w.yBottomInset;
  const win = { x: w.x0, y: y0, w: w.x1 - w.x0, h: y1 - y0 };
  const capFrac = (GAUGE_SLICES.cap.x1 - GAUGE_SLICES.cap.x0) / win.w;
  const bodyEnd = Math.max(0, v - capFrac);
  const pct = Math.round(v * 100);
  const label = t(labelKey);
  const shown = valueText ?? `${pct}%`;
  return (
    <div
      className={`skin-gauge ${className ?? ""}`}
      role="meter"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={pct}
      aria-valuetext={shown}
      data-role="gauge.status"
      data-color={color}
      data-value={v}
      style={{ position: "relative", width: designWidth(width), aspectRatio: `${size[0]} / ${size[1]}` }}
    >
      <SkinImage partId={variant.part} />
      <div className="skin-gauge-window" style={rectStyle(win, size)} aria-hidden="true">
        <div className="skin-gauge-track" style={{ position: "absolute", inset: 0, ...sliceBackground(url, size, GAUGE_SLICES.track.x0, GAUGE_SLICES.track.x1, y0, y1) }} />
        <div className="skin-gauge-fill" data-fill={v} style={{ position: "absolute", inset: 0, clipPath: `inset(0 ${((1 - v) * 100).toFixed(3)}% 0 0)` }}>
          <div style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: `${(bodyEnd * 100).toFixed(3)}%`, ...sliceBackground(url, size, GAUGE_SLICES.fill.x0, GAUGE_SLICES.fill.x1, y0, y1) }} />
          <div style={{ position: "absolute", top: 0, bottom: 0, left: `${(bodyEnd * 100).toFixed(3)}%`, width: `${(capFrac * 100).toFixed(3)}%`, ...sliceBackground(url, size, GAUGE_SLICES.cap.x0, GAUGE_SLICES.cap.x1, y0, y1) }} />
        </div>
      </div>
      <span className="skin-gauge-label" style={{ ...rectStyle({ x: 125, y: 45, w: 300, h: 90 }, size), fontSize: `calc(var(--u) * ${Math.max(12, width * 0.05)})` }}>{label}</span>
      <span className="skin-gauge-value" style={{ ...rectStyle(win, size), fontSize: `calc(var(--u) * ${Math.max(11, width * 0.042)})` }}>{shown}</span>
    </div>
  );
}
