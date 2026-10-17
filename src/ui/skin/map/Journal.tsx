import type { CSSProperties } from "react";
import { NineSliceFrame } from "../primitives.js";
import type { JournalViewModel } from "../../screens/journal-view-model.js";
import type { JournalKind } from "../../../systems/journal/journal-service.js";
import "./panels-fx.css";

export interface JournalProps {
  vm: JournalViewModel;
  width: number;
  selectedKind: JournalKind | "all";
  onSelectKind: (kind: JournalKind | "all") => void;
  labels: { title: string; all: string; kinds: Record<JournalKind, string>; day: string };
}

/** Notebook screen on the UI001 window: kind filter + entry cards. Undiscovered entries show only the masked title. */
export function Journal({ vm, width, selectedKind, onSelectKind, labels }: JournalProps) {
  const u = (n: number): string => `calc(var(--u) * ${(width * n).toFixed(1)})`;
  const tab = (id: JournalKind | "all", text: string) => (
    <button key={id} type="button" role="tab" className="fx-journal-tab" aria-selected={selectedKind === id} onClick={() => onSelectKind(id)}
      style={{ font: "inherit", fontWeight: 700, fontSize: u(0.026), cursor: "pointer", padding: `${u(0.006)} ${u(0.016)}`, borderRadius: u(0.01), border: `calc(var(--u) * 2) solid ${selectedKind === id ? "#c8892a" : "rgba(90,52,23,.35)"}`, background: selectedKind === id ? "rgba(232,182,74,.45)" : "rgba(255,248,230,.55)", color: "inherit" }}>{text}</button>
  );
  return (
    <section aria-label={labels.title} data-role="journal" style={{ width: `calc(var(--u) * ${width})` }}>
      <NineSliceFrame role="window.dialogue" scale={width / 3400} width={width} height={width * 0.9}>
        <h2 style={{ margin: `0 0 ${u(0.012)}`, fontSize: u(0.045) }}>{labels.title}</h2>
        <div role="tablist" style={{ display: "flex", gap: u(0.008), flexWrap: "wrap", marginBottom: u(0.012) }}>
          {tab("all", labels.all)}
          {vm.kinds.map((g) => tab(g.kind, `${labels.kinds[g.kind]} ${g.unlocked}/${g.count}`))}
        </div>
        {/* Keyed on the active kind so switching tabs replays the page-turn and the staggered reveal. */}
        <ul key={selectedKind} className="fx-journal-list" style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: u(0.008), maxHeight: u(0.66), overflow: "auto" }}>
          {vm.rows.map((row, i) => (
            <li key={row.id} className="fx-journal-entry" data-unlocked={row.unlocked} style={{ ["--i" as string]: i, padding: `${u(0.008)} ${u(0.014)}`, borderRadius: u(0.01), border: "calc(var(--u) * 2) solid rgba(90,52,23,.35)", background: "rgba(255,248,230,.55)", opacity: row.unlocked ? 1 : 0.55 } as CSSProperties}>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: u(0.03), fontWeight: 700 }}>
                <span>{row.title}</span>
                {row.discoveredDay !== undefined ? <span style={{ fontSize: u(0.022) }}>{labels.day.replace("{day}", String(row.discoveredDay))}</span> : null}
              </div>
              {row.body ? <p style={{ margin: `${u(0.003)} 0 0`, fontSize: u(0.024) }}>{row.body}</p> : null}
              {row.links.length ? <p style={{ margin: `${u(0.003)} 0 0`, fontSize: u(0.021), opacity: 0.85 }}>{row.links.map((l) => l.label).join(" / ")}</p> : null}
            </li>
          ))}
        </ul>
      </NineSliceFrame>
    </section>
  );
}
