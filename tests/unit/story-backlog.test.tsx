import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { StoryDialogueOverlay, appendLogEntry } from "../../src/ui/skin/map/StoryDialogueOverlay.js";
import type { DialogueDefinition } from "../../src/systems/dialogue/DialogueRunner.js";

describe("story backlog", () => {
  it("dedupes the same node and caps at 200 entries", () => {
    let log = appendLogEntry([], { seq: 1, nodeId: "a", speakerId: "koharu", textKey: "k.a" });
    log = appendLogEntry(log, { seq: 1, nodeId: "a", speakerId: "koharu", textKey: "k.a" });
    expect(log).toHaveLength(1);
    for (let i = 0; i < 250; i += 1) log = appendLogEntry(log, { seq: i + 2, nodeId: `n${i}`, speakerId: "koharu", textKey: `k.${i}` });
    expect(log).toHaveLength(200);
    expect(log[0]!.nodeId).toBe("n50");
  });

  it("renders a Log button and no unreached line", () => {
    const dialogue = { id: "d", eventId: "e", startNode: "l1", nodes: [
      { id: "l1", type: "line", speakerId: "koharu", textKey: "line.first", next: "l2" },
      { id: "l2", type: "line", speakerId: "koharu", textKey: "line.second" },
    ] } as unknown as DialogueDefinition;
    const html = renderToStaticMarkup(createElement(StoryDialogueOverlay, {
      dialogue, text: (key: string) => key, speakerName: () => "Koharu", hudT: ((key: string) => key) as never,
      onComplete: () => undefined, onCancel: () => undefined, labels: { close: "close" },
    }));
    expect(html).toContain('data-role="story.dialogue.log"');
    expect(html).toContain("line.first");
    expect(html).not.toContain("line.second");
    expect(html).not.toContain("story.dialogue.backlog");
  });
});
