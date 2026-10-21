/// <reference types="vite/client" />
import "./region-arrival.css";
import "./map-route.css";
import "./map-new-badge.css";
import type { CSSProperties } from "react";
import { useEffect, useMemo, useRef, useState } from "react";
import { SpriteStrip } from "../../fx/SpriteStrip.js";
import map002 from "../../../../assets/maps/map002.svg?raw";
import markers from "../../../../data/ui-skin/markers.json" with { type: "json" };
import type { FiveRegionMapViewModel } from "../../screens/five-region-map-view-model.js";

const markerUrls = import.meta.glob("../../../../assets/ui-parts/ui013/*.png", { eager: true, query: "?url", import: "default" }) as Record<string, string>;
const markerUrl = (i: number): string | undefined => markerUrls[`../../../../assets/ui-parts/ui013/ui013-marker-${i}.png`];
const markerSize = (i: number): [number, number] => (markers as unknown as Record<string, { size: [number, number] }>)[`ui013-marker-${i}`]!.size;

/** UI013 marker order (anchor, forest, mountain, castle, island) bound to the region by its map area. */
const MARKER_BY_AREA: Record<string, number> = { settsu: 0, tamba: 1, tajima: 2, harima: 3, awaji: 4 };
/** Shrink long names so they stay inside the label plate (CJK names are ~6 chars; Latin names can be 20+). Never below 0.07 of the marker width (longer names are ellipsized; the full name is the tooltip). */
export const labelScale = (name: string): number => {
  const units = [...name].reduce((sum, ch) => sum + (ch.charCodeAt(0) > 0x2e80 ? 1 : 0.55), 0);
  return Math.max(0.07, Math.min(0.12, 0.62 / Math.max(units, 1)));
};

/** Label plate of a sliced marker (source px of the 372x599 part). */
const LABEL = { x: 48, y: 352, w: 276, h: 104 };

interface AreaShape { area: string; d: string; cx: number; cy: number }

/** Parse the clickable polygons of MAP002 (one <g> per area) once; the same geometry draws and hit-tests. */
export function parseMap002(svg: string = map002): AreaShape[] {
  const doc = new DOMParser().parseFromString(svg, "image/svg+xml");
  return Array.from(doc.querySelectorAll("g[data-region]")).map((g) => {
    const d = Array.from(g.querySelectorAll("path")).map((p) => p.getAttribute("d") ?? "").join(" ");
    const nums = (d.match(/-?\d+(?:\.\d+)?/g) ?? []).map(Number);
    const xs = nums.filter((_, i) => i % 2 === 0);
    const ys = nums.filter((_, i) => i % 2 === 1);
    return { area: g.getAttribute("data-region")!, d, cx: (Math.min(...xs) + Math.max(...xs)) / 2, cy: (Math.min(...ys) + Math.max(...ys)) / 2 };
  });
}

export interface FiveRegionMapProps {
  vm: FiveRegionMapViewModel;
  saveIdentity?: string;
  /** Design-pixel size of the (square) map at 1920x1080. */
  size: number;
  selectedId: string | null;
  onSelect: (regionId: string) => void;
  labels: { mapAria: string; visited: string; events: string };
  /** Optional short names for the marker plates (region id -> text); the full name is used when absent. */
  markerLabels?: Readonly<Record<string, string>>;
}

/** Per-area tint so the five provinces read apart at a glance; visited areas get a warmer, brighter tint. */
const TINT: Record<string, { base: string; visited: string }> = {
  tajima: { base: "#9db7cf", visited: "#c4dbef" }, tamba: { base: "#82b08a", visited: "#b2d99a" }, harima: { base: "#d2b27a", visited: "#efd49a" },
  settsu: { base: "#8ab2c0", visited: "#b4dbe3" }, awaji: { base: "#7fc0b0", visited: "#a9e3cf" },
};
const SELECTED_FILL = "#f3cf6a";
/** Total on-screen time of the first-arrival banner (matches the fade keyframe in region-arrival.css). */
const ARRIVAL_MS = 2200;
/** Total on-screen time of the travel route (draw 600ms, then fade from 1.6s; matches map-route.css). */
const ROUTE_MS = 2200;

interface RoutePoint { x: number; y: number }
/** Quadratic curve from A to B in the 0..100 route viewBox; the control point sits at the midpoint raised by 15% of the distance. */
const routeD = (a: RoutePoint, b: RoutePoint): string => {
  const mx = (a.x + b.x) / 2;
  const my = (a.y + b.y) / 2 - 0.15 * Math.hypot(b.x - a.x, b.y - a.y);
  return `M ${a.x} ${a.y} Q ${mx} ${my} ${b.x} ${b.y}`;
};

/** OS-level reduced motion, read once at mount; the FX sprites then render nothing. */
const prefersReducedMotion = (): boolean =>
  typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * Clickable five-province map. Polygons are real <button>-like SVG groups (keyboard + pointer); the sea around them is not
 * clickable. UI013 markers sit on top with `pointer-events: none` so they never steal clicks from the polygon below.
 */
export function FiveRegionMap({ vm, saveIdentity, size, selectedId, onSelect, labels, markerLabels }: FiveRegionMapProps) {
  const shapes = useMemo(() => parseMap002(), []);
  const nodeByArea = new Map(vm.nodes.map((node) => [node.mapArea, node]));
  const px = (n: number): string => `calc(var(--u) * ${n})`;
  /** Area under the pointer (drives the hover scale of its marker; purely visual). */
  const [hoverArea, setHoverArea] = useState<string | null>(null);

  /* Decorative FX: a click ring (FX008) on every pick and a region-unlock burst (FX006) when a visited flag turns true.
     Each play is keyed by a sequence number so it restarts, and it removes itself when done. */
  const [reducedMotion] = useState(prefersReducedMotion);
  const [clickFx, setClickFx] = useState<{ n: number; regionId: string } | null>(null);
  const [unlockFx, setUnlockFx] = useState<{ n: number; regionId: string }[]>([]);
  /** First-arrival name banner: shown for ARRIVAL_MS after a region's visited flag turns true (display only). */
  const [arrival, setArrival] = useState<{ n: number; name: string } | null>(null);
  const seq = useRef(0);
  const visitedPrev = useRef<Map<string, boolean> | null>(null);
  const visitedIdentity = useRef(saveIdentity);
  const pick = (regionId: string): void => {
    onSelect(regionId);
    seq.current += 1;
    setClickFx({ n: seq.current, regionId });
  };
  /** Travel route from the previously selected region to the new one (display only; selection logic is unchanged). */
  const [route, setRoute] = useState<{ n: number; d: string } | null>(null);
  const routeSeq = useRef(0);
  const prevSelected = useRef<string | null>(selectedId);
  useEffect(() => {
    const from = prevSelected.current;
    prevSelected.current = selectedId;
    if (!from || !selectedId || from === selectedId) return;
    const pointOf = (regionId: string): RoutePoint | undefined => {
      const node = vm.nodes.find((item) => item.id === regionId);
      const shape = node ? shapes.find((s) => s.area === node.mapArea) : undefined;
      return shape ? { x: (shape.cx / 2048) * 100, y: (shape.cy / 2048) * 100 } : undefined;
    };
    const a = pointOf(from);
    const b = pointOf(selectedId);
    if (!a || !b) return;
    routeSeq.current += 1;
    setRoute({ n: routeSeq.current, d: routeD(a, b) });
  }, [selectedId, shapes, vm]);
  useEffect(() => {
    if (!route) return;
    const timer = window.setTimeout(() => setRoute((cur) => (cur?.n === route.n ? null : cur)), ROUTE_MS);
    return () => window.clearTimeout(timer);
  }, [route]);
  useEffect(() => {
    const now = new Map<string, boolean>(vm.nodes.map((node) => [node.id, node.visited === true]));
    if (visitedIdentity.current !== saveIdentity) {
      visitedIdentity.current = saveIdentity;
      visitedPrev.current = now;
      setUnlockFx([]);
      setArrival(null);
      return;
    }
    const prev = visitedPrev.current;
    visitedPrev.current = now;
    if (!prev) return; // first render: already-visited regions do not replay their unlock
    const fresh: { n: number; regionId: string }[] = [];
    now.forEach((visited, id) => {
      if (visited && prev.get(id) === false) {
        seq.current += 1;
        fresh.push({ n: seq.current, regionId: id });
      }
    });
    if (fresh.length > 0) {
      setUnlockFx((list) => [...list, ...fresh]);
      const last = fresh[fresh.length - 1]!;
      const name = vm.nodes.find((node) => node.id === last.regionId)?.name;
      if (name) setArrival({ n: last.n, name });
    }
  }, [saveIdentity, vm]);
  useEffect(() => {
    if (!arrival) return;
    const timer = window.setTimeout(() => setArrival((cur) => (cur?.n === arrival.n ? null : cur)), ARRIVAL_MS);
    return () => window.clearTimeout(timer);
  }, [arrival]);
  /** Centre of a region's marker (the marker box is translated -88% of its own height), as an absolute style for an FX sprite. */
  const burstStyle = (regionId: string): CSSProperties | undefined => {
    const shape = shapes.find((s) => nodeByArea.get(s.area)?.id === regionId);
    const index = shape ? MARKER_BY_AREA[shape.area] : undefined;
    if (!shape || index === undefined) return undefined;
    const [mw, mh] = markerSize(index);
    const markerH = size * 0.115 * (mh / mw);
    return { left: `${(shape.cx / 2048) * 100}%`, top: `calc(${(shape.cy / 2048) * 100}% - ${px(markerH * 0.38)})`, transform: "translate(-50%, -50%)" };
  };
  const clickStyle = clickFx ? burstStyle(clickFx.regionId) : undefined;
  return (
    <div data-role="map.five" style={{ position: "relative", width: px(size), height: px(size) }}>
      <svg viewBox="0 0 2048 2048" role="group" aria-label={labels.mapAria} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", filter: "drop-shadow(0 12px 18px rgba(30,16,8,.45))" }}>
        {shapes.map((shape) => {
          const node = nodeByArea.get(shape.area);
          if (!node) return null;
          const selected = node.id === selectedId;
          return (
            <path key={shape.area} className="skin-region" d={shape.d} role="button" tabIndex={0} aria-label={node.name} aria-pressed={selected}
              data-region-id={node.id} data-visited={node.visited} data-selected={selected}
              onClick={() => pick(node.id)}
              onPointerEnter={() => setHoverArea(shape.area)} onPointerLeave={() => setHoverArea((a) => (a === shape.area ? null : a))}
              onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); pick(node.id); } }}
              fill={selected ? SELECTED_FILL : (TINT[shape.area] ?? TINT["tamba"]!)[node.visited ? "visited" : "base"]} fillOpacity={selected ? 0.95 : 0.82}
              stroke={selected ? "#8a5a1e" : "#6a4a35"} strokeWidth={selected ? 9 : 5} strokeLinejoin="round" style={{ cursor: "pointer", transition: "fill .35s ease, fill-opacity .35s ease, stroke .25s ease, stroke-width .25s ease" }} />
          );
        })}
      </svg>
      {route ? (
        <svg key={`route-${route.n}`} className="map-route" aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="none" data-reduced-motion={reducedMotion ? "true" : undefined}>
          <mask id={`map-route-reveal-${route.n}`} maskUnits="userSpaceOnUse" x="0" y="0" width="100" height="100">
            <path className="map-route__reveal" d={route.d} pathLength={1} />
          </mask>
          <g mask={`url(#map-route-reveal-${route.n})`}>
            <path className="map-route__brass" d={route.d} pathLength={1} />
            <path className="map-route__cream" d={route.d} pathLength={1} />
          </g>
        </svg>
      ) : null}
      {shapes.map((shape) => {
        const node = nodeByArea.get(shape.area);
        const index = MARKER_BY_AREA[shape.area];
        if (!node || index === undefined) return null;
        const url = markerUrl(index);
        const [mw, mh] = markerSize(index);
        const width = size * 0.115;
        const plateText = markerLabels?.[node.id] ?? node.name;
        return (
          <div key={shape.area} data-marker={node.id} className={`fx-marker${node.id === selectedId ? " is-selected" : ""}${hoverArea === shape.area || node.id === selectedId ? " is-hover" : ""}`} style={{ position: "absolute", left: `${(shape.cx / 2048) * 100}%`, top: `${(shape.cy / 2048) * 100}%`, width: px(width), transform: "translate(-50%, -88%)", pointerEvents: "none" }}>
            {url ? <img className="fx-marker-art" src={url} alt="" draggable={false} style={{ width: "100%", display: "block" }} /> : <div className="fx-marker-art" data-missing-part={`ui013-marker-${index}`} style={{ width: "100%", aspectRatio: `${mw}/${mh}`, background: "#8a5a1e" }} />}
            <span style={{ position: "absolute", left: `${(LABEL.x / mw) * 100}%`, top: `${(LABEL.y / mh) * 100}%`, width: `${(LABEL.w / mw) * 100}%`, height: `${(LABEL.h / mh) * 100}%`, display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 700, color: "#4a2d17", fontSize: px(width * labelScale(plateText)), whiteSpace: "nowrap" }} title={node.name}><span style={{ maxWidth: "100%", overflow: "hidden", textOverflow: "ellipsis" }}>{plateText}</span></span>
            {node.availableEvents > 0 ? <span className="fx-badge" aria-label={`${labels.events} ${node.availableEvents}`} style={{ position: "absolute", right: "-4%", top: "2%", minWidth: px(width * 0.2), height: px(width * 0.2), borderRadius: "50%", background: "#d8422f", color: "#fff", fontWeight: 700, fontSize: px(width * 0.12), display: "grid", placeItems: "center", border: `${px(2)} solid #fff7e8` }}>{node.availableEvents}</span> : null}
            {node.availableEvents > 0 ? <span aria-hidden="true" className="map-new-badge">!</span> : null}
            {node.visited ? <span aria-hidden="true" className="fx-pop" style={{ position: "absolute", left: "-2%", top: "4%", fontSize: px(width * 0.2), filter: "drop-shadow(0 1px 2px rgba(0,0,0,.5))" }}>✔</span> : null}
          </div>
        );
      })}
      {clickFx && clickStyle ? (
        <SpriteStrip key={`click-${clickFx.n}`} id="FX008" size={px(size * 0.26)} className="fx-map-burst" style={clickStyle} reducedMotion={reducedMotion}
          onDone={() => setClickFx((cur) => (cur?.n === clickFx.n ? null : cur))} />
      ) : null}
      {unlockFx.map((fx) => {
        const style = burstStyle(fx.regionId);
        return style ? (
          <SpriteStrip key={`unlock-${fx.n}`} id="FX006" size={px(size * 0.3)} className="fx-map-burst" style={style} reducedMotion={reducedMotion}
            onDone={() => setUnlockFx((list) => list.filter((item) => item.n !== fx.n))} />
        ) : null;
      })}
      {arrival ? (
        <div key={`arrival-${arrival.n}`} className="region-arrival" aria-hidden="true" data-reduced-motion={reducedMotion ? "true" : undefined}>
          <div className="region-arrival__ribbon">
            <span className="region-arrival__name">{arrival.name}</span>
          </div>
        </div>
      ) : null}
    </div>
  );
}
