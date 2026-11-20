import { describe, expect, it } from "vitest";
import { DialogueRunner, type DialogueDefinition } from "../../src/systems/dialogue/DialogueRunner.js";

const dialogue: DialogueDefinition = { id: "test", eventId: "T", startNode: "a", nodes: [
  { id: "a", type: "line", speakerId: "koharu", textKey: "a", expressionId: "CH1", effectId: "FX1", next: "choice" },
  { id: "choice", type: "choice", options: [{ id: "yes", textKey: "yes", next: "b" }, { id: "no", textKey: "no", next: "c" }] },
  { id: "b", type: "line", speakerId: "gen", textKey: "b", expressionId: "CH2", effectId: "FX2", next: "end" },
  { id: "c", type: "line", speakerId: "gen", textKey: "c", next: "end" },
] };

describe("DialogueRunner", () => {
  it("advances lines, exposes choices, and preserves presentation IDs", () => {
    const runner = new DialogueRunner(dialogue);
    expect(runner.current()).toMatchObject({ nodeId: "a", expressionId: "CH1", effectId: "FX1" });
    expect(runner.advance()).toMatchObject({ nodeId: "choice", type: "choice" });
    expect(runner.choose("yes")).toMatchObject({ nodeId: "b", expressionId: "CH2", effectId: "FX2" });
  });

  it("supports auto switching and skip without carrying old effects", () => {
    const runner = new DialogueRunner(dialogue);
    expect(runner.setAutoAdvance(true)).toMatchObject({ nodeId: "a" });
    expect(runner.skip()).toMatchObject({ nodeId: "choice" });
    expect(runner.choose("no")).toEqual({ nodeId: "c", type: "line", speakerId: "gen", textKey: "c" });
    expect(runner.advance()).toBeNull();
    expect(runner.isComplete).toBe(true);
  });

  it("keeps the validated dialogue graph stable when its owner later edits it", () => {
    const source: DialogueDefinition = structuredClone(dialogue);
    const runner = new DialogueRunner(source);

    const first = source.nodes[0];
    if (first?.type === "line") first.next = "c";
    const choice = source.nodes.find((node) => node.type === "choice");
    if (choice?.type === "choice") choice.options[0]!.next = "c";
    source.nodes.splice(1, 1);

    expect(runner.advance()).toMatchObject({ nodeId: "choice", type: "choice" });
    expect(runner.choose("yes")).toMatchObject({ nodeId: "b", type: "line", textKey: "b" });
  });
});
