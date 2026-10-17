import type { CSSProperties, ReactNode } from "react";
import { NineSliceFrame, SkinImage } from "../primitives.js";
import { Hud } from "../hud/Hud.js";
import { TopMenuTabs, type TopMenuId } from "../hud/TopMenuTabs.js";
import type { HudTranslate } from "../hud/strings.js";
import type { FiveRegionMapViewModel, RegionEventRow } from "../../screens/five-region-map-view-model.js";
import { FiveRegionMap } from "./FiveRegionMap.js";
import { RegionInfoPanel } from "./FixedPanels.js";

export interface FiveRegionMapScreenProps {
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

const px = (n: number): string => `calc(var(--u) * ${n})`;
const at = (x: number, y: number, w?: number, z = 2): CSSProperties => ({ position: "absolute", left: px(x), top: px(y), ...(w === undefined ? {} : { width: px(w) }), zIndex: z });

/**
 * Story-mode five-province map at the 1920x1080 design size: harbour backdrop, Koharu's comment (left), clickable map (centre),
 * region detail with events and ingredients (right), shared navigation (top). Presentational: state and commands come from the parent.
 */
export function FiveRegionMapScreen(p: FiveRegionMapScreenProps) {
  const selected = p.vm.selected;
  const L = p.labels;
  const nextEvent = selected?.events.find((e) => e.status === "available") ?? selected?.events.find((e) => e.status === "complete");
  const needsObjective = nextEvent?.status === "available" && nextEvent.objective !== "dialogue" && !nextEvent.objectiveMet;
  const seasonText = (ing: NonNullable<typeof selected>["ingredients"][number]): string => (ing.seasons === undefined ? "" : ing.seasons === "all" ? L.season.allYear : ing.seasons.map((s) => L.season.names[s]).join("・"));
  const cards: [ReactNode, ReactNode, ReactNode] = [0, 1, 2].map((i) => {
    const ing = selected?.ingredients[i];
    if (!ing) return null;
    const src = ingredientImage(ing.visualAssetId);
    return (
      <span key={i} data-ingredient={ing.id} data-unlocked={ing.unlocked} data-in-season={ing.inSeasonNow} data-cookable={ing.cookable}
        style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: px(0), fontSize: px(14), lineHeight: 1.15, opacity: ing.unlocked ? 1 : 0.6 }}>
        {src ? <img src={src} alt="" draggable={false} style={{ width: px(40), height: px(40), objectFit: "contain" }} /> : null}
        <span style={{ fontWeight: 700 }}>{ing.name}</span>
        <span data-role="map.season" style={{ fontSize: px(13), color: ing.inSeasonNow ? "#2f7a3a" : "#6a4a35" }}>{seasonText(ing)}{ing.inSeasonNow && ing.seasons !== "all" ? ` ${L.season.inSeason}` : ""}</span>
      </span>
    );
  }) as [ReactNode, ReactNode, ReactNode];
  return (
    <div className={`five-map-screen ${p.className ?? ""}`} style={{ position: "relative", width: px(1920), height: px(1080), overflow: "hidden", background: "#2a1c12" }}>
      {p.backgroundSrc ? <img src={p.backgroundSrc} alt="" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }} /> : null}
      <div aria-hidden="true" style={{ position: "absolute", inset: 0, background: "linear-gradient(180deg, rgba(40,24,12,.18), rgba(40,24,12,.42))" }} />
      {/* decorative: sea glint + drifting clouds (fx-ambient); pointer-events none, behind the map */}
      <div aria-hidden="true" className="fx-ambient">
        <span className="fx-shimmer" />
        <span className="fx-cloud fx-cloud-a" />
        <span className="fx-cloud fx-cloud-b" />
        <span className="fx-cloud fx-cloud-c" />
      </div>

      <div style={at(40, 24, undefined, 5)}><Hud day={p.day} phase="morning" money={p.money} t={p.hudT} plateWidth={330} /></div>
      <div style={at(1010, 14, undefined, 5)}><TopMenuTabs selected="map" labels={p.labels.topMenu} {...(p.onTopMenu ? { onSelect: p.onTopMenu } : {})} /></div>

      {/* left: Koharu */}
      {p.portraitSrc ? <img src={p.portraitSrc} alt="" style={{ ...at(-60, 150, 520, 2) }} /> : null}
      <div style={at(20, 800, 430, 4)} data-role="map.koharu">
        <div style={{ position: "relative" }}>
          <SkinImage partId="ui017-r0c0" />
          <div style={{ position: "absolute", left: "18%", top: "28%", width: "70%", fontSize: px(21), fontWeight: 700, lineHeight: 1.35, color: "#5a3517" }}>{selected ? L.koharuSelected : L.koharuHint}</div>
        </div>
      </div>

      {/* centre: map */}
      <div style={at(430, 150, 860, 3)}>
        <FiveRegionMap vm={p.vm} size={860} selectedId={p.selectedId} onSelect={p.onSelect} labels={{ mapAria: L.mapAria, visited: L.visited, events: L.events }} {...(p.markerLabels ? { markerLabels: p.markerLabels } : {})} />
      </div>
      <div style={{ ...at(440, 1000, 840, 4), textAlign: "center", color: "#fff7e8", fontWeight: 700, fontSize: px(24), textShadow: "0 1px 3px rgba(30,16,8,.9)" }}>{L.progress.replace("{n}", String(p.vm.visitedCount))}</div>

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
          <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: px(4), maxHeight: px(190), overflow: "auto" }}>
            {(selected?.events ?? []).map((e) => (
              <li key={e.id} data-status={e.status} style={{ fontSize: px(19), fontWeight: 700, opacity: e.status === "locked" ? 0.5 : 1 }}>
                <span aria-hidden="true">{e.status === "complete" ? "✓" : e.status === "available" ? "●" : "🔒"}</span> {e.title}{e.status !== "locked" && e.objective !== "dialogue" ? <span data-role="map.objective-tag" style={{ marginLeft: px(8), fontSize: px(14), padding: `0 ${px(6)}`, borderRadius: px(6), background: "rgba(200,137,42,.35)" }}>{L.objectiveTag[e.objective]}</span> : null}
              </li>
            ))}
          </ul>
        </NineSliceFrame>
      </div>
      {p.overlay}
    </div>
  );
}
