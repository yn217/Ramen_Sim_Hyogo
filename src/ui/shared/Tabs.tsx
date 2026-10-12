/**
 * UI01 Tabs: a WAI-ARIA tablist with a single tabpanel.
 *
 * - Roving tabindex: only the selected tab is in the Tab order. Arrow keys move
 *   focus and select the target (automatic activation). Home and End go to the
 *   first and last enabled tab. Arrows wrap at the ends.
 * - Disabled tabs use aria-disabled, can't be selected, and are skipped by keys.
 * - Controlled: pass `value` and `onChange`. The parent owns the selection.
 *   Uncontrolled: pass `defaultValue`. Only the selection is kept here. It is UI state,
 *   not domain state.
 * - If the requested id is missing or disabled, the first enabled tab is shown.
 *   `onChange` is not called for that fallback. The parent should correct its value.
 *
 * Keyboard handling is DOM-level and stays inside the tablist. It is not routed through
 * InputManager. The app must not feed the same key to both, or focus will move twice
 * (see the report).
 */
import { useId, useRef, useState, type JSX, type KeyboardEvent, type ReactNode } from "react";
import type { SharedTranslate } from "./Hud.js";

export interface TabItem {
  readonly id: string;
  readonly labelKey: string;
  readonly disabled?: boolean;
}

export type TabsOrientation = "horizontal" | "vertical";

/**
 * Returns the id of the tab that a navigation key moves to, or undefined when the key
 * is not a navigation key or no enabled tab exists. Pure, so it can be tested without a DOM.
 */
export function resolveTabNavigation(
  tabs: readonly TabItem[],
  currentId: string,
  key: string,
  orientation: TabsOrientation = "horizontal",
): string | undefined {
  const count = tabs.length;
  if (count === 0) return undefined;
  const enabled = tabs.filter((tab) => tab.disabled !== true);
  if (key === "Home") return enabled[0]?.id;
  if (key === "End") return enabled[enabled.length - 1]?.id;

  const step = navigationStep(key, orientation);
  if (step === undefined) return undefined;
  const index = tabs.findIndex((tab) => tab.id === currentId);
  // Without a current match, forward starts before the first tab and backward starts after the last.
  let cursor = index < 0 ? (step > 0 ? -1 : 0) : index;
  for (let visited = 0; visited < count; visited++) {
    cursor = (cursor + step + count) % count;
    const candidate = tabs[cursor]!;
    if (candidate.disabled !== true) return candidate.id;
  }
  return undefined;
}

/** The tab to show: the requested id when it exists and is enabled, else the first enabled tab. */
export function resolveSelectedTab(tabs: readonly TabItem[], requestedId: string | undefined): string | undefined {
  const requested = requestedId === undefined ? undefined : tabs.find((tab) => tab.id === requestedId);
  if (requested && requested.disabled !== true) return requested.id;
  return tabs.find((tab) => tab.disabled !== true)?.id;
}

function navigationStep(key: string, orientation: TabsOrientation): 1 | -1 | undefined {
  if (orientation === "horizontal") {
    if (key === "ArrowRight") return 1;
    if (key === "ArrowLeft") return -1;
    return undefined;
  }
  if (key === "ArrowDown") return 1;
  if (key === "ArrowUp") return -1;
  return undefined;
}

export interface TabsProps {
  readonly t: SharedTranslate;
  readonly tabs: readonly TabItem[];
  /** Localization key for the tablist's accessible name. */
  readonly ariaLabelKey: string;
  /** Controlled selection. When set, the parent must update it in onChange. */
  readonly value?: string;
  /** Initial selection when uncontrolled. Ignored when `value` is set. */
  readonly defaultValue?: string;
  readonly onChange?: (id: string) => void;
  readonly orientation?: TabsOrientation;
  readonly className?: string;
  /** Content of the tabpanel for the selected tab. */
  readonly children?: ReactNode;
}

export function Tabs(props: TabsProps): JSX.Element {
  const { t, tabs, onChange, children } = props;
  const orientation: TabsOrientation = props.orientation ?? "horizontal";
  const baseId = useId();
  const panelId = `${baseId}-panel`;
  const tabRefs = useRef<Map<string, HTMLButtonElement>>(new Map());

  const controlled = props.value !== undefined;
  const [uncontrolledId, setUncontrolledId] = useState<string | undefined>(props.defaultValue);
  const selectedId = resolveSelectedTab(tabs, controlled ? props.value : uncontrolledId);

  const select = (id: string): void => {
    const tab = tabs.find((candidate) => candidate.id === id);
    if (!tab || tab.disabled === true) return;
    if (!controlled) setUncontrolledId(id);
    if (id !== selectedId) onChange?.(id);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>, tabId: string): void => {
    if (event.nativeEvent.isComposing) return;
    const target = resolveTabNavigation(tabs, tabId, event.key, orientation);
    if (target === undefined) return;
    event.preventDefault();
    tabRefs.current.get(target)?.focus();
    select(target);
  };

  const classes = ["ui-tabs", props.className].filter((value): value is string => Boolean(value)).join(" ");

  return (
    <div className={classes} data-orientation={orientation}>
      <div role="tablist" aria-label={t(props.ariaLabelKey)} aria-orientation={orientation} className="ui-tabs__list">
        {tabs.map((tab) => {
          const selected = tab.id === selectedId;
          const disabled = tab.disabled === true;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              id={tabDomId(baseId, tab.id)}
              className="ui-tabs__tab"
              aria-selected={selected}
              aria-controls={panelId}
              aria-disabled={disabled ? true : undefined}
              tabIndex={selected ? 0 : -1}
              data-tab-id={tab.id}
              data-selected={selected ? "true" : undefined}
              ref={(node) => {
                if (node) tabRefs.current.set(tab.id, node);
                else tabRefs.current.delete(tab.id);
              }}
              onClick={() => select(tab.id)}
              onKeyDown={(event) => onKeyDown(event, tab.id)}
            >
              {t(tab.labelKey)}
            </button>
          );
        })}
      </div>
      <div
        role="tabpanel"
        id={panelId}
        className="ui-tabs__panel"
        tabIndex={0}
        aria-labelledby={selectedId === undefined ? undefined : tabDomId(baseId, selectedId)}
      >
        {children}
      </div>
    </div>
  );
}

function tabDomId(baseId: string, tabId: string): string {
  return `${baseId}-tab-${tabId}`;
}
