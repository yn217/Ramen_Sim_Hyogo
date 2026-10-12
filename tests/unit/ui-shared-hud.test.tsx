import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { Hud, type SharedTranslate } from "../../src/ui/shared/index.js";

/** Marks every resolved key so a test can tell translated text from a hard-coded literal. */
const marked: SharedTranslate = (key, params) => {
  const suffix = params === undefined ? "" : ` ${Object.entries(params).map(([name, value]) => `${name}=${value}`).join(" ")}`;
  return `⟦${key}${suffix}⟧`;
};

function textSegments(markup: string): string[] {
  return markup
    .replace(/<[^>]+>/g, "\n")
    .split("\n")
    .map((segment) => segment.trim())
    .filter((segment) => segment.length > 0);
}

const baseProps = {
  t: marked,
  money: 1200,
  date: { key: "hud.date.value", params: { day: 3 } },
  phase: { key: "hud.phase.service" },
  fame: 7,
  reputation: 42,
};

describe("Hud", () => {
  it("renders every value from props through the caller translator", () => {
    const markup = renderToStaticMarkup(<Hud {...baseProps} />);
    expect(markup).toContain("⟦shop.money.value amount=1200⟧");
    expect(markup).toContain("⟦hud.date.value day=3⟧");
    expect(markup).toContain("⟦hud.phase.service⟧");
    expect(markup).toContain(">7<");
    expect(markup).toContain(">42<");
  });

  it("uses text keys for every visible label and the region name", () => {
    const markup = renderToStaticMarkup(<Hud {...baseProps} />);
    for (const segment of textSegments(markup)) {
      // Fame and reputation are formatted numbers, not localized words.
      if (/^[\d,.+#-]+$/.test(segment)) continue;
      expect(segment, segment).toMatch(/^⟦.*⟧$/);
    }
    expect(markup).toContain('aria-label="⟦hud.aria_label⟧"');
  });

  it("passes through pointer input by default and marks it on the root", () => {
    const markup = renderToStaticMarkup(<Hud {...baseProps} />);
    expect(markup).toContain('data-pointer="passthrough"');
  });

  it("can be declared interactive when it contains controls", () => {
    const markup = renderToStaticMarkup(<Hud {...baseProps} pointerMode="interactive" />);
    expect(markup).toContain('data-pointer="interactive"');
  });

  it("formats numbers with the supplied formatter and labels with overridden keys", () => {
    const markup = renderToStaticMarkup(
      <Hud
        {...baseProps}
        formatNumber={(value) => `#${value}`}
        labelKeys={{ money: "custom.money", fame: "custom.fame" }}
      />,
    );
    expect(markup).toContain("⟦shop.money.value amount=#1200⟧");
    expect(markup).toContain("⟦custom.money⟧");
    expect(markup).toContain("⟦custom.fame⟧");
    expect(markup).toContain(">#7<");
  });

  it("reflects the latest money prop without keeping its own copy", () => {
    const first = renderToStaticMarkup(<Hud {...baseProps} money={100} />);
    const second = renderToStaticMarkup(<Hud {...baseProps} money={250} />);
    expect(first).toContain("amount=100");
    expect(second).toContain("amount=250");
    expect(second).not.toContain("amount=100");
  });
});
