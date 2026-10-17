import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { NineSliceFrame, SkinImage } from "../primitives.js";
import { Hud } from "../hud/Hud.js";
import { TopMenuTabs, type TopMenuId } from "../hud/TopMenuTabs.js";
import type { HudTranslate } from "../hud/strings.js";
import type { FiveRegionMapViewModel, RegionEventRow } from "../../screens/five-region-map-view-model.js";
import { FiveRegionMap } from "./FiveRegionMap.js";
import { RegionInfoPanel } from "./FixedPanels.js";

export interface FiveRegionMapScreenProps {
  /** In-app reduced-motion setting; the OS preference is handled by CSS. */
  reducedMotion?: boolean;
  vm: FiveRegionMapViewModel;
  selectedId: string | null;
  onSelect: (regionId: string) => void;
  /** Visit is a command owned by the caller (ExplorationService, idempotent by visit id); the screen only requests it. */
  onVisit: (regionId: string) => void;
  onPlayEvent: (eventId: string) => void;
  /** The event needs a cooking / contest result first: the shell routes the player there (the dialogue alone cannot complete it). */
  onRequestObjective?: (event: RegionEventRow) => void;
  /** "Back" on the region panel (leave the map). */
  onBack?: () => void;
  onTopMenu?: (id: TopMenuId) => void;
  day: number;
  money: number;
  hudT: HudTranslate;
  backgroundSrc?: string | undefined;
  portraitSrc?: string | undefined;
  sceneSrcByRegion?: Readonly<Record<string, string>>;
  markerLabels?: Readonly<Record<string, string>>;
  labels: {
    topMenu: Record<TopMenuId, string>;
    mapAria: string; visited: string; events: string; noSelection: string; koharuHint: string; koharuSelected: string;
    visit: string; visitedDone: string; play: string; playObjective: Record<"recipe_experiment" | "contest_entry" | "other", string>; objectiveTag: Record<"recipe_experiment" | "contest_entry" | "other", string>; ingredients: string; progress: string; back: string; eventsTitle: string;
    /** Provisional MAP02 season display. */
    season: { names: Record<"spring" | "summer" | "autumn" | "winter", string>; allYear: string; inSeason: string; now: string; displayOnly: string };
  };
  /** Modal layer (story dialogue) drawn above the screen; the screen itself stays presentational. */
  overlay?: ReactNode;
  className?: string;
}

const ingredientImgs = import.meta.glob("../../../../assets/food/ingredients/ing0*.png", { eager: true, query: "?url", import: "default" }) as Record<string, string>;
/** ING006 -> assets/food/ingredients/ing006.png (the plain, non-oblique sprite); undefined when the asset has no such file. */
export const ingredientImage = (assetId: string | undefined): string | undefined => (assetId ? ingredientImgs[`../../../../assets/food/ingredients/${assetId.toLowerCase()}.png`] : undefined);

type MapSeason = "spring" | "summer" | "autumn" | "winter";
/** Seasonal ambient particles per map view (decorative, aria-hidden). */
const SEASON_PARTICLE_COUNT = 18;
/** Deterministic pseudo-random value in [0, 1) from a particle index and a salt (no Math.random in render). */
const fxRand = (i: number, salt: number): number => (((i + 1) * salt) % 97) / 97;
/** Per-particle CSS custom properties: position, timing, size and drift. Shapes and motion live in map-fx.css. */
const seasonParticleStyle = (season: MapSeason, i: number): CSSProperties => {
  const r = (salt: number): number => fxRand(i, salt);
  const dur = season === "summer" ? 3.5 + r(11) * 2.5 : season === "spring" ? 11 + r(11) * 5 : season === "autumn" ? 9 + r(11) * 5 : 12 + r(11) * 6;
  const vars: Record<string, string> = {
    "--fx-x": `${(r(31) * 100).toFixed(2)}%`,
    "--fx-y": `${(52 + r(67) * 40).toFixed(2)}%`,
    "--fx-delay": `${(-r(53) * 16).toFixed(2)}s`,
    "--fx-dur": `${dur.toFixed(2)}s`,
    "--fx-size": `calc(var(--u) * ${(8 + r(17) * 8).toFixed(1)})`,
    "--fx-sway": `calc(var(--u) * ${(r(41) * 200 - 100).toFixed(1)})`,
    "--fx-dx": `calc(var(--u) * ${(r(71) * 120 - 60).toFixed(1)})`,
    "--fx-dy": `calc(var(--u) * ${(r(79) * 80 - 40).toFixed(1)})`,
    "--fx-blink": `${(2.5 + r(83) * 2).toFixed(2)}s`,
  };
  return vars as CSSProperties;
};

const px = (n: number): string =>`calc(var(--u) * ${n})`;
const at = (x: number, y: number, w?: number, z = 2): CSSProperties => ({ position: "absolute", left: px(x), top: px(y), ...(w === undefined ? {} : { width: px(w) }), zIndex: z });

/** Decorative HUD / panel motion timing. Count-up and typewriter also check prefers-reduced-motion in JS. */
const COUNT_MS = 600;
const TYPE_CPS = 45;
const VISIT_STARS = 6;
const EVENT_ROW_STAGGER_MS = 60;

const prefersReducedMotion = (): boolean =>
  typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Eases the displayed number from its last value to `target` over COUNT_MS; the final value is exactly `target`. */
function useCountUp(target: number): number {
  const [shown, setShown] = useState(target);
  const shownRef = useRef(target);
  useEffect(() => {
    const from = shownRef.current;
    if (from === target) return;
    if (prefersReducedMotion()) {
      shownRef.current = target;
      setShown(target);
      return;
    }
    let raf = 0;
    const t0 = performance.now();
    const step = (now: number): void => {
      const k = Math.min(1, (now - t0) / COUNT_MS);
      const eased = 1 - Math.pow(1 - k, 3);
      const v = k >= 1 ? target : Math.round(from + (target - from) * eased);
      shownRef.current = v;
      setShown(v);
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [target]);
  return shown;
}

/** Number of characters revealed for `text` at TYPE_CPS; restarts whenever the text changes. */
function useTypedCount(text: string): number {
  const total = Array.from(text).length;
  const [n, setN] = useState(0);
  useLayoutEffect(() => {
    if (prefersReducedMotion()) {
      setN(total);
      return;
    }
    setN(0);
    let raf = 0;
    const t0 = performance.now();
    const step = (now: number): void => {
      const k = Math.min(total, Math.floor(((now - t0) * TYPE_CPS) / 1000));
      setN(k);
      if (k < total) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [text, total]);
  return n;
}

/**
 * Restarts a one-shot CSS class on a DOM element (used for plates inside the shared Hud, which this screen does not render itself).
 * The class is removed after `ms`; timers are cleared on unmount.
 */
function usePulseClass(): (el: Element | null | undefined, cls: string, ms: number) => void {
  const timers = useRef(new Map<Element, number>());
  useEffect(() => {
    const map = timers.current;
    return () => {
      map.forEach((id) => window.clearTimeout(id));
      map.clear();
    };
  }, []);
  return useCallback((el: Element | null | undefined, cls: string, ms: number) => {
    if (!el || prefersReducedMotion()) return;
    const prev = timers.current.get(el);
    if (prev !== undefined) window.clearTimeout(prev);
    el.classList.remove(cls);
    void (el as HTMLElement).offsetWidth;
    el.classList.add(cls);
    timers.current.set(el, window.setTimeout(() => {
      el.classList.remove(cls);
      timers.current.delete(el);
    }, ms));
  }, []);
}

const starStyle = (deg: number): CSSProperties => ({ "--fx-ang": `${deg}deg` } as Record<string, string>) as CSSProperties;

/**
 * Story-mode five-province map at the 1920x1080 design size: harbour backdrop, Koharu's comment (left), clickable map (centre),
 * region detail with events and ingredients (right), shared navigation (top). Presentational: state and commands come from the parent.
 */
export function FiveRegionMapScreen(p: FiveRegionMapScreenProps) {
  const selected = p.vm.selected;
  /** Season for ambient effects: the selected region's current season when the vm provides it, else spring. */
  const season: MapSeason = selected?.currentSeason ?? "spring";
  const L = p.labels;
  // Prefer an event the player can play right now, so an unmet objective event never hides the region's other available events.
  const nextEvent = selected?.events.find((e) => e.status === "available" && (e.objective === "dialogue" || e.objectiveMet))
    ?? selected?.events.find((e) => e.status === "available")
    ?? selected?.events.find((e) => e.status === "complete");
  const needsObjective = nextEvent?.status === "available" && nextEvent.objective !== "dialogue" && !nextEvent.objectiveMet;
  /** Event row that gets the gentle pulse: the next one the player can act on. */
  const nextRowId = nextEvent?.status === "available" ? nextEvent.id : undefined;
  const bubbleText = selected ? L.koharuSelected : L.koharuHint;
  const bubbleTyped = useTypedCount(bubbleText);
  const bubbleChars = Array.from(bubbleText);
  const hudRef = useRef<HTMLDivElement>(null);
  const pulse = usePulseClass();
  /** Money counts from the previous value to the new one; Hud formats the displayed number itself (same hudT call). */
  const shownMoney = useCountUp(p.money);
  const prevMoney = useRef(p.money);
  useLayoutEffect(() => {
    if (prevMoney.current === p.money) return;
    prevMoney.current = p.money;
    pulse(hudRef.current?.querySelector('[data-role="hud.money"]'), "fx-gold-glow", 900);
  }, [p.money, pulse]);
  const prevDay = useRef(p.day);
  useLayoutEffect(() => {
    if (prevDay.current === p.day) return;
    prevDay.current = p.day;
    const hud = hudRef.current;
    pulse(hud?.querySelector('[data-role="hud.date"] .skin-hud-text'), "fx-day-flip", 800);
    pulse(hud?.querySelector('[data-role="hud.date"]'), "fx-sunrise", 1200);
  }, [p.day, pulse]);
  const visitedCount = p.vm.visitedCount;
  const prevVisited = useRef(visitedCount);
  const [visitBurst, setVisitBurst] = useState(0);
  useEffect(() => {
    if (visitedCount > prevVisited.current) setVisitBurst((b) => b + 1);
    prevVisited.current = visitedCount;
  }, [visitedCount]);
  const progressSplit = L.progress.split("{n}");
  const progressNode: ReactNode = progressSplit.length === 2
    ? (<>{progressSplit[0]}<span key={visitBurst} className={visitBurst > 0 ? "fx-visit-num fx-visit-pop" : "fx-visit-num"}>{visitedCount}</span>{progressSplit[1]}</>)
    : L.progress.replace("{n}", String(visitedCount));
  const seasonText = (ing: NonNullable<typeof selected>["ingredients"][number]): string => (ing.seasons === undefined ? "" : ing.seasons === "all" ? L.season.allYear : ing.seasons.map((s) => L.season.names[s]).join("・"));
  const cards: [ReactNode, ReactNode, ReactNode] = [0, 1, 2].map((i) => {
    const ing = selected?.ingredients[i];
    if (!ing) return null;
    const src = ingredientImage(ing.visualAssetId);
    return (
      <span key={i} className={ing.unlocked ? "fx-chip" : "fx-chip fx-chip-locked"} data-ingredient={ing.id} data-unlocked={ing.unlocked} data-in-season={ing.inSeasonNow} data-cookable={ing.cookable}
        style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: px(0), fontSize: px(14), lineHeight: 1.15, opacity: ing.unlocked ? 1 : 0.6 }}>
        {src ? <img src={src} alt="" draggable={false} style={{ width: px(40), height: px(40), objectFit: "contain" }} /> : null}
        <span style={{ fontWeight: 700 }}>{ing.name}</span>
        <span data-role="map.season" style={{ fontSize: px(13), color: ing.inSeasonNow ? "#2f7a3a" : "#6a4a35" }}>{seasonText(ing)}{ing.inSeasonNow && ing.seasons !== "all" ? ` ${L.season.inSeason}` : ""}</span>
      </span>
    );
  }) as [ReactNode, ReactNode, ReactNode];
  return (
    <div className={`five-map-screen ${p.className ?? ""}`} data-reduced-motion={p.reducedMotion ? "true" : undefined} style={{ position: "relative", width: px(1920), height: px(1080), overflow: "hidden", background: "#2a1c12" }}>
      {p.backgroundSrc ? <img src={p.backgroundSrc} alt="" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }} /> : null}
      <div aria-hidden="true" style={{ position: "absolute", inset: 0, background: "linear-gradient(180deg, rgba(40,24,12,.18), rgba(40,24,12,.42))" }} />
      {/* decorative: sea glint, drifting clouds, seasonal tint and particles (fx-ambient); pointer-events none, behind the map */}
      <div aria-hidden="true" className="fx-ambient" data-season={season}>
        <span className="fx-shimmer" />
        <span className="fx-cloud fx-cloud-a" />
        <span className="fx-cloud fx-cloud-b" />
        <span className="fx-cloud fx-cloud-c" />
        <span className="fx-season-tint" />
        {Array.from({ length: SEASON_PARTICLE_COUNT }, (_, i) => (
          <span key={i} className="fx-season-p" style={seasonParticleStyle(season, i)} />
        ))}
      </div>

      <div ref={hudRef} style={at(40, 24, undefined, 5)}><Hud day={p.day} phase="morning" money={shownMoney} t={p.hudT} plateWidth={330} /></div>
      <div style={at(1010, 14, undefined, 5)}><TopMenuTabs selected="map" labels={p.labels.topMenu} {...(p.onTopMenu ? { onSelect: p.onTopMenu } : {})} /></div>

      {/* left: Koharu */}
      {p.portraitSrc ? <img src={p.portraitSrc} alt="" style={{ ...at(-60, 150, 520, 2) }} /> : null}
      <div style={at(20, 800, 430, 4)} data-role="map.koharu">
        <div style={{ position: "relative" }}>
          <SkinImage partId="ui017-r0c0" />
          <div key={bubbleText} className="fx-bubble-pop map-bubble-text" style={{ position: "absolute", left: "18%", top: "28%", width: "70%", fontSize: px(21), fontWeight: 700, lineHeight: 1.35, color: "#5a3517" }}>
            {/* typewriter copy is decorative; the full line is announced once through the live region below */}
            <span aria-hidden="true">{bubbleChars.slice(0, bubbleTyped).join("")}<span style={{ opacity: 0 }}>{bubbleChars.slice(bubbleTyped).join("")}</span></span>
            <span className="fx-sr-only" aria-live="polite">{bubbleText}</span>
          </div>
        </div>
      </div>

      {/* centre: map */}
      <div style={at(430, 150, 860, 3)}>
        <FiveRegionMap vm={p.vm} size={860} selectedId={p.selectedId} onSelect={p.onSelect} labels={{ mapAria: L.mapAria, visited: L.visited, events: L.events }} {...(p.markerLabels ? { markerLabels: p.markerLabels } : {})} />
      </div>
      <div style={{ ...at(440, 1000, 840, 4), textAlign: "center", color: "#fff7e8", fontWeight: 700, fontSize: px(24), textShadow: "0 1px 3px rgba(30,16,8,.9)" }}>
        {progressNode}
        {visitBurst > 0 ? (
          <span key={visitBurst} aria-hidden="true" className="fx-star-burst">
            {Array.from({ length: VISIT_STARS }, (_, i) => (
              <span key={i} className="fx-star" style={starStyle(Math.round((i * 360) / VISIT_STARS))} />
            ))}
          </span>
        ) : null}
      </div>

      {/* right: region detail */}
      <div key={selected?.node.id ?? "none"} className="fx-panel-in" style={at(1300, 120, 600, 4)} data-role="map.detail">
        <RegionInfoPanel width={600} title={selected?.node.name ?? L.noSelection} description={nextEvent ? (nextEvent.summary || nextEvent.title) : selected ? "" : L.noSelection}
          {...(selected && p.sceneSrcByRegion?.[selected.node.id] ? { sceneSrc: p.sceneSrcByRegion[selected.node.id]! } : {})}
          cards={cards}
          buttons={[
            { label: L.back, onPress: () => p.onBack?.() },
            { label: selected?.node.visited ? L.visitedDone : L.visit, onPress: () => { if (selected && !selected.node.visited) p.onVisit(selected.node.id); } },
            { label: needsObjective && nextEvent && nextEvent.objective !== "dialogue" ? L.playObjective[nextEvent.objective] : L.play, onPress: () => {
              if (nextEvent?.status !== "available") return;
              if (needsObjective) p.onRequestObjective?.(nextEvent);
              else p.onPlayEvent(nextEvent.id);
            } },
          ]} />
      </div>
      <div style={at(1300, 720, 600, 4)} data-role="map.events">
        <NineSliceFrame role="window.dialogue" scale={0.12} width={600} height={290}>
          <h3 style={{ margin: "0 0 calc(var(--u) * 6)", fontSize: px(24) }}>{L.eventsTitle}{selected ? ` ${selected.node.completedEvents}/${selected.node.totalEvents}` : ""}{selected?.currentSeason ? ` · ${L.season.now}: ${L.season.names[selected.currentSeason]}` : ""}</h3>
          <ul key={selected?.node.id ?? "none"} style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: px(4), maxHeight: px(190), overflow: "auto" }}>
            {(selected?.events ?? []).map((e, i) => (
              <li key={e.id} data-status={e.status} className={e.id === nextRowId ? "fx-row-in fx-row-next" : "fx-row-in"} style={{ fontSize: px(19), fontWeight: 700, opacity: e.status === "locked" ? 0.5 : 1, animationDelay: `${i * EVENT_ROW_STAGGER_MS}ms` }}>
                <span aria-hidden="true">{e.status === "complete" ? "✓" : e.status === "available" ? "●" : "🔒"}</span>{" "}
                {e.status === "available" ? (
                  <button type="button" data-event-id={e.id} aria-label={`${e.title}${e.objective !== "dialogue" ? ` · ${L.objectiveTag[e.objective]}` : ""}`}
                    onClick={() => {
                      if (e.objective !== "dialogue" && !e.objectiveMet) p.onRequestObjective?.(e);
                      else p.onPlayEvent(e.id);
                    }}
                    style={{ border: 0, padding: 0, background: "transparent", color: "inherit", font: "inherit", fontWeight: "inherit", textAlign: "left", cursor: "pointer", textDecoration: "underline", textDecorationColor: "rgba(138,90,30,.45)" }}>{e.title}</button>
                ) : e.title}{e.status !== "locked" && e.objective !== "dialogue" ? <span data-role="map.objective-tag" style={{ marginLeft: px(8), fontSize: px(14), padding: `0 ${px(6)}`, borderRadius: px(6), background: "rgba(200,137,42,.35)" }}>{L.objectiveTag[e.objective]}</span> : null}
              </li>
            ))}
          </ul>
        </NineSliceFrame>
      </div>
      {p.overlay}
    </div>
  );
}
