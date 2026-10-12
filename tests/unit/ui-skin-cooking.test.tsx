import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ActionBar } from "../../src/ui/skin/cooking/ActionBar.js";
import { CookingTabs } from "../../src/ui/skin/cooking/CookingTabs.js";
import { IngredientCard } from "../../src/ui/skin/cooking/IngredientCard.js";
import { cookingStrings, createT, type Lang } from "../../src/ui/skin/cooking/strings.js";
import { TastingResultPanel } from "../../src/ui/skin/cooking/TastingResultPanel.js";
import { TechniqueButton } from "../../src/ui/skin/cooking/TechniqueButton.js";
import { ToppingSlotGrid12 } from "../../src/ui/skin/cooking/ToppingSlotGrid12.js";

const langs: Lang[] = ["ja", "en"];
const scores = { taste: 80, texture: 60, visual: 70, novelty: 40, regionalIdentity: 90, costEfficiency: 50 };
const noop = () => undefined;

describe("cooking skin strings", () => {
  it("ja and en define the same keys with non-empty text", () => {
    expect(Object.keys(cookingStrings.en).sort()).toEqual(Object.keys(cookingStrings.ja).sort());
    for (const lang of langs) for (const v of Object.values(cookingStrings[lang])) expect(v.length).toBeGreaterThan(0);
  });
});

describe.each(langs)("cooking skin components (%s)", (lang) => {
  const t = createT(lang);
  const noMissing = (html: string) => expect(html).not.toMatch(/cooking\.[a-zA-Z]+\./);

  it("renders ingredient card; locked is not operable", () => {
    const ok = renderToString(<IngredientCard id="ing001" name="Onion" onSelect={noop} t={t} />);
    expect(ok).toContain("Onion");
    expect(ok).not.toContain("disabled");
    const locked = renderToString(<IngredientCard id="ing002" name="Garlic" locked onSelect={noop} t={t} />);
    expect(locked).toContain("disabled");
    expect(locked).toContain('aria-disabled="true"');
    expect(locked).toContain(t("cooking.ingredient.locked"));
    noMissing(ok + locked);
  });

  it("renders exactly 12 slots; disabled slots are aria-disabled", () => {
    const html = renderToString(<ToppingSlotGrid12 slots={[{ id: "a", name: "Egg" }, { disabled: true }, ...Array(20).fill(undefined)]} selectedIndex={0} t={t} />);
    expect(html.match(/data-slot-index=/g)).toHaveLength(12);
    expect(html.match(/aria-disabled="true"/g)).toHaveLength(1);
    expect(html).toContain('data-state="selected"');
    noMissing(html);
    expect(renderToString(<ToppingSlotGrid12 slots={[]} t={t} />).match(/data-slot-index=/g)).toHaveLength(12);
  });

  it("renders four tabs in a tablist", () => {
    const html = renderToString(<CookingTabs selected="broth" onSelect={noop} t={t} />);
    expect(html).toContain('role="tablist"');
    expect(html.match(/role="tab"/g)).toHaveLength(4);
    expect(html.match(/aria-selected="true"/g)).toHaveLength(1);
    noMissing(html);
  });

  it("renders technique button and action bar; busy disables", () => {
    const idle = renderToString(<TechniqueButton technique="roast" label={t("cooking.action.roast")} onApply={noop} />);
    expect(idle).not.toContain("disabled");
    expect(renderToString(<TechniqueButton technique="roast" label="x" busy onApply={noop} />)).toContain("disabled");
    const bar = renderToString(<ActionBar onTaste={noop} onSave={noop} onUndo={noop} onRedo={noop} t={t} />);
    expect(bar).toContain(`aria-label="${t("cooking.action.undo")}"`);
    expect(bar).toContain(`aria-label="${t("cooking.action.redo")}"`);
    expect(bar).toContain(t("cooking.action.taste"));
    expect(renderToString(<ActionBar onTaste={noop} onSave={noop} onUndo={noop} onRedo={noop} canUndo={false} t={t} />)).toContain("disabled");
    noMissing(idle + bar);
  });

  it("renders result panel with 4 gauges, hint axes, cost and vessel cover", () => {
    const html = renderToString(<TastingResultPanel scores={scores} comment="Nice" hint="More salt" grade="A" cost={480} vesselImage="/bowl.png" t={t} />);
    expect(html.match(/role="meter"/g)).toHaveLength(4);
    expect(html).toContain('data-axis="novelty"');
    expect(html).toContain('data-axis="costEfficiency"');
    expect(html).toContain("480");
    expect(html).toContain('data-testid="vessel-cover"');
    expect(html).toContain("/bowl.png");
    noMissing(html);
  });
});
