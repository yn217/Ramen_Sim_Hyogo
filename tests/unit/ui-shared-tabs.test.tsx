import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import {
  Tabs,
  resolveSelectedTab,
  resolveTabNavigation,
  type SharedTranslate,
  type TabItem,
} from "../../src/ui/shared/index.js";

const marked: SharedTranslate = (key) => `⟦${key}⟧`;

const tabs: TabItem[] = [
  { id: "map", labelKey: "menu.map" },
  { id: "cooking", labelKey: "menu.cooking", disabled: true },
  { id: "shop", labelKey: "menu.shop" },
  { id: "events", labelKey: "menu.events" },
];

describe("resolveTabNavigation", () => {
  it("moves right and left to the next enabled tab, skipping disabled tabs", () => {
    expect(resolveTabNavigation(tabs, "map", "ArrowRight")).toBe("shop");
    expect(resolveTabNavigation(tabs, "shop", "ArrowLeft")).toBe("map");
  });

  it("wraps at both ends", () => {
    expect(resolveTabNavigation(tabs, "events", "ArrowRight")).toBe("map");
    expect(resolveTabNavigation(tabs, "map", "ArrowLeft")).toBe("events");
  });

  it("moves to the first and last enabled tab with Home and End", () => {
    expect(resolveTabNavigation(tabs, "events", "Home")).toBe("map");
    expect(resolveTabNavigation(tabs, "map", "End")).toBe("events");
  });

  it("ignores arrow keys for the other orientation and unrelated keys", () => {
    expect(resolveTabNavigation(tabs, "map", "ArrowDown")).toBeUndefined();
    expect(resolveTabNavigation(tabs, "map", "Enter")).toBeUndefined();
    expect(resolveTabNavigation(tabs, "map", "Tab")).toBeUndefined();
  });

  it("uses up and down in vertical orientation", () => {
    expect(resolveTabNavigation(tabs, "map", "ArrowDown", "vertical")).toBe("shop");
    expect(resolveTabNavigation(tabs, "shop", "ArrowUp", "vertical")).toBe("map");
    expect(resolveTabNavigation(tabs, "map", "ArrowRight", "vertical")).toBeUndefined();
  });

  it("returns nothing when every tab is disabled or there are no tabs", () => {
    const allDisabled: TabItem[] = [{ id: "a", labelKey: "a", disabled: true }];
    expect(resolveTabNavigation(allDisabled, "a", "ArrowRight")).toBeUndefined();
    expect(resolveTabNavigation(allDisabled, "a", "Home")).toBeUndefined();
    expect(resolveTabNavigation([], "a", "ArrowRight")).toBeUndefined();
  });

  it("starts from the edge when the current id is unknown", () => {
    expect(resolveTabNavigation(tabs, "missing", "ArrowRight")).toBe("map");
    expect(resolveTabNavigation(tabs, "missing", "ArrowLeft")).toBe("events");
  });

  it("returns the current tab when it is the only enabled one", () => {
    const single: TabItem[] = [{ id: "only", labelKey: "o" }, { id: "off", labelKey: "f", disabled: true }];
    expect(resolveTabNavigation(single, "only", "ArrowRight")).toBe("only");
  });
});

describe("resolveSelectedTab", () => {
  it("keeps a requested enabled tab", () => {
    expect(resolveSelectedTab(tabs, "shop")).toBe("shop");
  });

  it("falls back to the first enabled tab for a missing or disabled request", () => {
    expect(resolveSelectedTab(tabs, "cooking")).toBe("map");
    expect(resolveSelectedTab(tabs, "unknown")).toBe("map");
    expect(resolveSelectedTab(tabs, undefined)).toBe("map");
  });

  it("returns undefined when no tab is enabled", () => {
    expect(resolveSelectedTab([{ id: "a", labelKey: "a", disabled: true }], undefined)).toBeUndefined();
  });
});

describe("Tabs markup", () => {
  it("renders a tablist with one selected tab in the Tab order", () => {
    const markup = renderToStaticMarkup(
      <Tabs t={marked} tabs={tabs} ariaLabelKey="menu.aria" defaultValue="shop">
        <p>body</p>
      </Tabs>,
    );
    expect(markup).toContain('role="tablist"');
    expect(markup).toContain('aria-label="⟦menu.aria⟧"');
    expect(markup.match(/role="tab"/g)).toHaveLength(4);
    expect(markup.match(/aria-selected="true"/g)).toHaveLength(1);
    // Only the selected tab is in the Tab order. The tabpanel itself is focusable (tabindex 0) by design.
    expect(markup.match(/<button[^>]*tabindex="0"/g)).toHaveLength(1);
    expect(markup.match(/<button[^>]*tabindex="-1"/g)).toHaveLength(3);
    expect(markup).toContain("<p>body</p>");
  });

  it("marks disabled tabs with aria-disabled and renders their labels through t", () => {
    const markup = renderToStaticMarkup(<Tabs t={marked} tabs={tabs} ariaLabelKey="menu.aria" />);
    expect(markup.match(/aria-disabled="true"/g)).toHaveLength(1);
    expect(markup).toContain("⟦menu.cooking⟧");
    expect(markup).not.toMatch(/>(Map|Cooking|Shop|Events)</);
  });

  it("connects each tab to the tabpanel with matching ids", () => {
    const markup = renderToStaticMarkup(<Tabs t={marked} tabs={tabs} ariaLabelKey="menu.aria" defaultValue="map" />);
    const panelId = /role="tabpanel" id="([^"]+)"/.exec(markup)?.[1];
    expect(panelId).toBeTruthy();
    expect(markup).toContain(`aria-controls="${panelId}"`);
    const selectedTabId = /id="([^"]+)" class="ui-tabs__tab"[^>]*aria-selected="true"/.exec(markup)?.[1]
      ?? /aria-selected="true"[^>]*id="([^"]+)"/.exec(markup)?.[1];
    expect(selectedTabId).toBeTruthy();
    expect(markup).toContain(`aria-labelledby="${selectedTabId}"`);
  });

  it("shows the controlled value over defaultValue", () => {
    const markup = renderToStaticMarkup(
      <Tabs t={marked} tabs={tabs} ariaLabelKey="menu.aria" value="events" defaultValue="map" onChange={() => undefined} />,
    );
    expect(markup).toMatch(/data-tab-id="events"[^>]*data-selected="true"/);
    expect(markup).not.toMatch(/data-tab-id="map"[^>]*data-selected="true"/);
  });

  it("shows the first enabled tab when the controlled value is disabled", () => {
    const markup = renderToStaticMarkup(<Tabs t={marked} tabs={tabs} ariaLabelKey="menu.aria" value="cooking" onChange={() => undefined} />);
    expect(markup).toMatch(/data-tab-id="map"[^>]*data-selected="true"/);
    expect(markup).not.toMatch(/data-tab-id="cooking"[^>]*data-selected="true"/);
  });

  it("uses vertical orientation on the tablist when requested", () => {
    const markup = renderToStaticMarkup(<Tabs t={marked} tabs={tabs} ariaLabelKey="menu.aria" orientation="vertical" />);
    expect(markup).toContain('aria-orientation="vertical"');
    expect(markup).toContain('data-orientation="vertical"');
  });
});
