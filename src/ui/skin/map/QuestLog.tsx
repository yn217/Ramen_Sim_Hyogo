import type { CSSProperties } from "react";
import { NineSliceFrame } from "../primitives.js";
import type { QuestLogViewModel, QuestRowViewModel } from "../../screens/quest-log-view-model.js";
import "./panels-fx.css";
import "./quest-log-fx.css";

export interface QuestLogProps {
  vm: QuestLogViewModel;
  /** Design-pixel width at 1920x1080. */
  width: number;
  labels: { title: string; complete: string; available: string; locked: string; tracking: string; track: string };
  onTrack?: (questId: string) => void;
}

const BADGE: Record<QuestRowViewModel["status"], string> = { complete: "✓", active: "▶", available: "●", locked: "🔒" };

/** Quest list on the UI001 parchment window. Rows are real buttons; locked rows are inert and show no story text. */
export function QuestLog({ vm, width, labels, onTrack }: QuestLogProps) {
  const u = (n: number): string => `calc(var(--u) * ${(width * n).toFixed(1)})`;
  return (
    <section aria-label={labels.title} data-role="quest.log" className="fx-quest-log" style={{ width: `calc(var(--u) * ${width})` }}>
      <NineSliceFrame role="window.dialogue" scale={width / 3400} width={width} height={width * 1.05}>
        <header style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: u(0.015) }}>
          <h2 style={{ margin: 0, fontSize: u(0.045) }}>{labels.title}</h2>
          <span style={{ fontSize: u(0.026), fontWeight: 700 }}>{labels.complete} {vm.counts.complete}/{vm.counts.total}</span>
        </header>
        {vm.tracked ? <p data-role="quest.tracked" style={{ margin: `0 0 ${u(0.012)}`, fontSize: u(0.028), fontWeight: 700 }}>{labels.tracking}: {vm.tracked.title}</p> : null}
        <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: u(0.008), maxHeight: u(0.82), overflow: "auto" }}>
          {vm.rows.map((row, i) => {
            const locked = row.status === "locked";
            return (
              <li key={row.id} className="fx-quest-item" style={{ ["--i" as string]: i } as CSSProperties}>
                <button type="button" className="fx-quest-row" disabled={locked} aria-current={row.tracked || undefined} data-status={row.status} onClick={() => onTrack?.(row.id)}
                  style={{ width: "100%", textAlign: "left", font: "inherit", color: "inherit", cursor: locked ? "not-allowed" : "pointer", padding: `${u(0.008)} ${u(0.014)}`, border: `calc(var(--u) * 2) solid ${row.tracked ? "#c8892a" : "rgba(90,52,23,.35)"}`, borderRadius: u(0.01), background: row.status === "complete" ? "rgba(120,160,90,.2)" : "rgba(255,248,230,.55)", opacity: locked ? 0.55 : 1 }}>
                  {/* Re-mounted only on the tracked row, so the marker pops each time tracking moves here. */}
                  {row.tracked ? <span className="fx-track-mark" aria-hidden="true" /> : null}
                  <span style={{ display: "flex", gap: u(0.012), alignItems: "baseline", fontSize: u(0.03), fontWeight: 700 }}>
                    <span aria-hidden="true" className={row.status === "complete" ? "fx-check-stamp" : undefined}>{BADGE[row.status]}</span><span>{row.title}</span>
                  </span>
                  {row.summary ? <span style={{ display: "block", fontSize: u(0.024), marginTop: u(0.003) }}>{row.summary}</span> : null}
                </button>
              </li>
            );
          })}
        </ul>
      </NineSliceFrame>
    </section>
  );
}
