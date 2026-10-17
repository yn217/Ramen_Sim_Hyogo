import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { StoryRewardReveal } from "../../src/ui/skin/map/StoryRewardReveal.js";
import type { StoryRewardSummary } from "../../src/ui/screens/story-map-session.js";

const labels = { title: "t", ingredient: "i", technique: "q", money: "m", dismiss: "d", koharu: { ingredient: "K-ING", technique: "K-TEC", money: "K-MON" } };
const render = (summary: StoryRewardSummary, reducedMotion: boolean) => renderToStaticMarkup(createElement(StoryRewardReveal, {
  summary, reducedMotion, labels, itemName: (id: string) => id, techniqueName: (id: string) => id, ingredientImage: () => undefined, onClose: () => undefined,
}));

describe("#83 Koharu reward reaction", () => {
  it("shows the line for the most notable kind once everything is shown", () => {
    const summary = { ingredientIds: ["onion"], techniqueIds: ["roast"], moneyDelta: 100 } as unknown as StoryRewardSummary;
    const html = render(summary, true);
    expect(html).toContain("K-ING");
    expect(html).toContain("story-reward__koharu--static");
    expect(render({ ingredientIds: [], techniqueIds: [], moneyDelta: 50 } as unknown as StoryRewardSummary, true)).toContain("K-MON");
  });
  it("waits until every reward is revealed when motion is on", () => {
    const html = render({ ingredientIds: ["onion", "octopus"], techniqueIds: ["roast"], moneyDelta: 0 } as unknown as StoryRewardSummary, false);
    expect(html).not.toContain("K-ING");
  });
});
