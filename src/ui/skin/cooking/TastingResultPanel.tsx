import { getRole, type FixedLayoutRole, type Rect } from "../skin-data.js";
import { SkinImage, designWidth, rectStyle } from "../primitives.js";
import type { TFn } from "./strings.js";

export type TastingAxis = "taste" | "texture" | "visual" | "novelty" | "regionalIdentity" | "costEfficiency";
/** Axes drawn on the four gauge rows (heart / star / leaf / drop icons in the artwork); the rest go to the hint area. */
export const GAUGE_AXES: readonly TastingAxis[] = ["taste", "texture", "visual", "regionalIdentity"];
export const HINT_AXES: readonly TastingAxis[] = ["novelty", "costEfficiency"];

export interface TastingResultPanelProps {
  /** Axis scores in 0..100. */
  scores: Record<TastingAxis, number>;
  /** Localised evaluation comment. */
  comment: string;
  /** Localised improvement hint (optional). */
  hint?: string;
  /** Localised grade label such as "A". */
  grade?: string;
  /** Ingredient cost in yen. */
  cost?: number;
  /** Image URL of the finished bowl; covers the baked-in fake checkerboard of the window. */
  vesselImage?: string;
  t: TFn;
  /** Design-pixel width at 1920x1080. */
  width?: number;
}

const clamp = (v: number) => Math.max(0, Math.min(100, Number.isFinite(v) ? v : 0));
// The value track inside each 400x72 gauge row (measured on ui021: track spans x 636..920 of the row at 542).
const TRACK = { x: 94, y: 9, w: 284, h: 54 };
const COLORS = ["#d94a5a", "#e5a823", "#4f9a45", "#3f87c9"];

export function TastingResultPanel({ scores, comment, hint, grade, cost, vesselImage, t, width = 1100 }: TastingResultPanelProps) {
  const def = getRole("panel.result", "fixedLayout") as FixedLayoutRole;
  const k = width / def.size[0];
  const fs = (n: number) => `calc(var(--u) * ${(n * k).toFixed(2)})`;
  const r = (name: string) => def.regions[name] as Rect;
  const rows = def.regions["gaugeRows"] as Rect[];
  const vessel = r("vessel");
  return (
    <section className="skin-result-panel" aria-label={t("cooking.result.title")} style={{ position: "relative", width: designWidth(width), aspectRatio: `${def.size[0]} / ${def.size[1]}` }}>
      <SkinImage partId={def.part} />
      {/* Covers the fake transparency checkerboard baked into the vessel window (skin.json defects). */}
      <div data-testid="vessel-cover" role="img" aria-label={t("cooking.result.vessel")} style={{ ...rectStyle({ x: vessel.x + 12, y: vessel.y + 12, w: vessel.w - 24, h: vessel.h - 24 }, def.size), borderRadius: "50%", overflow: "hidden", background: "#e9dcc2", display: "flex", alignItems: "center", justifyContent: "center" }}>
        {vesselImage ? <img src={vesselImage} alt="" draggable={false} style={{ width: "100%", height: "100%", objectFit: "contain" }} /> : null}
      </div>
      {GAUGE_AXES.map((axis, i) => {
        const row = rows[i]!;
        const value = clamp(scores[axis]);
        return (
          <div key={axis} data-axis={axis} style={rectStyle(row, def.size)}>
            <div role="meter" aria-label={t(`cooking.axis.${axis}`)} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(value)} style={{ position: "absolute", left: `${(TRACK.x / row.w) * 100}%`, top: `${(TRACK.y / row.h) * 100}%`, width: `${(TRACK.w / row.w) * 100}%`, height: `${(TRACK.h / row.h) * 100}%`, borderRadius: 999, overflow: "hidden" }}>
              <div style={{ width: `${value}%`, height: "100%", background: COLORS[i], opacity: 0.85, borderRadius: 999 }} />
              <span style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "space-between", padding: "0 6%", fontWeight: 700, color: "var(--skin-text)", fontSize: fs(28) }}>
                <span>{t(`cooking.axis.${axis}`)}</span><span>{Math.round(value)}</span>
              </span>
            </div>
          </div>
        );
      })}
      <div data-testid="grade" style={{ ...rectStyle(r("grade"), def.size), display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 800, color: "var(--skin-text)", fontSize: fs(44) }}>
        {grade ? <span aria-label={`${t("cooking.result.grade")} ${grade}`}>{grade}</span> : null}
      </div>
      <div data-testid="hint" style={{ ...rectStyle(r("hint"), def.size), boxSizing: "border-box", padding: fs(18), overflow: "hidden", color: "var(--skin-text)", fontSize: fs(30), lineHeight: 1.35, display: "flex", flexDirection: "column", gap: fs(6) }}>
        <p style={{ margin: 0, fontWeight: 700 }}>{comment}</p>
        {hint ? <p style={{ margin: 0 }}><b>{t("cooking.result.hint")}</b>: {hint}</p> : null}
        <p style={{ margin: 0, display: "flex", flexWrap: "wrap", columnGap: fs(28) }}>
          {HINT_AXES.map((axis) => <span key={axis} data-axis={axis}>{t(`cooking.axis.${axis}`)} {Math.round(clamp(scores[axis]))}</span>)}
          {cost !== undefined ? <span data-testid="cost">{t("cooking.result.cost")} {cost}</span> : null}
        </p>
      </div>
    </section>
  );
}
