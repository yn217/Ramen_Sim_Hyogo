/// <reference types="vite/client" />
import type { CSSProperties, ReactNode } from "react";
import { designWidth, rectStyle } from "../primitives.js";
import type { Rect } from "../skin-data.js";
import "./panels-fx.css";

// UI012 / UI018 are single, non-9-sliceable illustrations: drawn as whole images (never stretched non-uniformly);
// all text/content is React inside measured regions (source pixels of the original sheets).
const urls = import.meta.glob("../../../../assets/ui/{ui012,ui018}/*.png", { eager: true, query: "?url", import: "default" }) as Record<string, string>;
const find = (name: string): string | undefined => Object.entries(urls).find(([k]) => k.endsWith(name))?.[1];

const R = (x: number, y: number, w: number, h: number): Rect => ({ x, y, w, h });
export const UI012_SIZE: [number, number] = [1312, 1199];
export const UI012_REGIONS = {
  scene: R(140, 205, 395, 490), title: R(590, 200, 600, 240),
  cards: [R(590, 545, 170, 150), R(805, 545, 170, 150), R(1015, 545, 170, 150)],
  description: R(120, 785, 1070, 135),
  buttons: [R(115, 998, 310, 82), R(490, 998, 320, 82), R(872, 998, 320, 82)],
} as const;
export const UI018_SIZE: [number, number] = [2048, 768];
export const UI018_TEXT = R(420, 230, 1210, 300);

/** Missing-art placeholder. The asset id is a developer aid, shown only in dev builds (players never see internal ids). */
function Missing({ id }: { id: string }) { return <div className="skin-img-missing" data-missing-part={id} aria-hidden="true">{import.meta.env.DEV ? id : null}</div>; }
const text = (extra?: CSSProperties): CSSProperties => ({ position: "absolute", display: "flex", alignItems: "center", justifyContent: "center", textAlign: "center", color: "#4a2d17", fontWeight: 700, overflow: "hidden", ...extra });

export interface RegionInfoPanelProps {
  /** Design-pixel width at 1920x1080. */
  width: number;
  title: string; description: string;
  /** Optional scenery image URL drawn in the left window; the sheet's placeholder scenery shows through otherwise. */
  sceneSrc?: string;
  cards?: readonly [ReactNode, ReactNode, ReactNode];
  buttons?: readonly [{ label: string; onPress?: () => void }, { label: string; onPress?: () => void }, { label: string; onPress?: () => void }];
}
export function RegionInfoPanel({ width, title, description, sceneSrc, cards, buttons }: RegionInfoPanelProps) {
  const src = find("ui012-region-info-panel.png");
  const size = UI012_SIZE;
  const fs = (n: number) => `calc(var(--u) * ${(width * n).toFixed(1)})`;
  return (
    <div data-role="panel.regionInfo" className="fx-panel-enter" style={{ position: "relative", width: designWidth(width), aspectRatio: `${size[0]} / ${size[1]}` }}>
      {src ? <img src={src} alt="" draggable={false} style={{ width: "100%", display: "block" }} /> : <Missing id="UI012" />}
      {sceneSrc ? <img src={sceneSrc} alt="" style={{ ...rectStyle(UI012_REGIONS.scene, size), objectFit: "cover" }} /> : <div aria-hidden="true" data-role="map.scene.placeholder" style={{ ...rectStyle(UI012_REGIONS.scene, size), boxSizing: "border-box", background: "#fbf1d9", border: "2px dashed #c9993f", pointerEvents: "none" }} />}
      <div style={text({ ...rectStyle(UI012_REGIONS.title, size), fontSize: fs(0.04) })}>{title}</div>
      {cards?.map((c, i) => <div key={i} style={text({ ...rectStyle(UI012_REGIONS.cards[i]!, size), fontSize: fs(0.022) })}>{c}</div>)}
      <div style={text({ ...rectStyle(UI012_REGIONS.description, size), fontSize: fs(0.026), fontWeight: 600 })}>{description}</div>
      {buttons?.map((b, i) => (
        <button key={i} type="button" className="fx-press" onClick={b.onPress} style={{ ...text({ ...rectStyle(UI012_REGIONS.buttons[i]!, size), fontSize: fs(0.028) }), background: "transparent", border: 0, cursor: "pointer", color: i === 0 ? "#4a2d17" : "#fff7e8", textShadow: i === 0 ? "none" : "0 1px 2px rgba(40,10,0,.7)" }}>{b.label}</button>
      ))}
    </div>
  );
}

export function EventBanner({ width, title, body }: { width: number; title: string; body?: string }) {
  const src = find("ui018-event-banner.png");
  const size = UI018_SIZE;
  return (
    <div data-role="banner.event" role="status" className="fx-panel-enter" style={{ position: "relative", width: designWidth(width), aspectRatio: `${size[0]} / ${size[1]}`, pointerEvents: "none" }}>
      {src ? <img src={src} alt="" draggable={false} style={{ width: "100%", display: "block" }} /> : <Missing id="UI018" />}
      <div style={text({ ...rectStyle(UI018_TEXT, size), flexDirection: "column", gap: designWidth(width * 0.006) })}>
        <span style={{ fontSize: `calc(var(--u) * ${(width * 0.045).toFixed(1)})` }}>{title}</span>
        {body ? <span style={{ fontSize: `calc(var(--u) * ${(width * 0.024).toFixed(1)})`, fontWeight: 600 }}>{body}</span> : null}
      </div>
    </div>
  );
}
