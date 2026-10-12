import { SpriteButton } from "../primitives.js";

export type TopMenuId = "map" | "cooking" | "shop" | "festival";
export const TOP_MENU_IDS: readonly TopMenuId[] = ["map", "cooking", "shop", "festival"];

export interface TopMenuTabsProps {
  selected?: TopMenuId;
  /** Localised label per tab (the tab art is icon-only, so the label is real text drawn under the medallion). */
  labels: Record<TopMenuId, string>;
  onSelect?: (id: TopMenuId) => void;
  disabledTabs?: readonly TopMenuId[];
  navLabel?: string;
  /** Design-pixel width of one tab at 1920x1080. */
  tabWidth?: number;
}

export function TopMenuTabs({ selected, labels, onSelect, disabledTabs = [], navLabel = "top menu", tabWidth = 162 }: TopMenuTabsProps) {
  return (
    <nav aria-label={navLabel} style={{ display: "flex", gap: `calc(var(--u) * 6)` }}>
      {TOP_MENU_IDS.map((id) => (
        <div key={id} style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
          <SpriteButton role="tab.topMenu" variant={id} width={tabWidth} selected={selected === id} disabled={disabledTabs.includes(id)} ariaLabel={labels[id]} {...(onSelect ? { onPress: () => onSelect(id) } : {})} />
          <span aria-hidden="true" style={{ marginTop: `calc(var(--u) * 2)`, fontSize: `calc(var(--u) * ${tabWidth * 0.12})`, fontWeight: 700, color: "#fff7e8", textShadow: "0 1px 3px rgba(40,16,4,.95), 0 0 6px rgba(40,16,4,.8)" }}>{labels[id]}</span>
        </div>
      ))}
    </nav>
  );
}
