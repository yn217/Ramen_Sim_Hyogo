export type DialogueLine = { id: string; type: "line"; speakerId: string; textKey: string; expressionId?: string; effectId?: string; next: string };
export type DialogueChoice = { id: string; type: "choice"; options: Array<{ id: string; textKey: string; next: string }> };
export type DialogueNode = DialogueLine | DialogueChoice;
export type DialogueDefinition = { id: string; eventId: string; startNode: string; nodes: DialogueNode[] };
export type DialogueView = { nodeId: string; type: "line"; speakerId: string; textKey: string; expressionId?: string; effectId?: string } | { nodeId: string; type: "choice"; options: DialogueChoice["options"] };

export class DialogueRunner {
  private readonly nodes: ReadonlyMap<string, DialogueNode>;
  private nodeId: string;
  private auto = false;
  private ended = false;

  constructor(dialogue: DialogueDefinition) {
    const snapshot = structuredClone(dialogue);
    this.nodes = new Map(snapshot.nodes.map((node) => [node.id, node]));
    this.nodeId = snapshot.startNode;
    this.assertNode(this.nodeId);
  }

  get autoAdvance(): boolean { return this.auto; }
  get isComplete(): boolean { return this.ended; }

  current(): DialogueView | null {
    if (this.ended) return null;
    const node = this.getNode(this.nodeId);
    return node.type === "line"
      ? { nodeId: node.id, type: "line", speakerId: node.speakerId, textKey: node.textKey, ...(node.expressionId === undefined ? {} : { expressionId: node.expressionId }), ...(node.effectId === undefined ? {} : { effectId: node.effectId }) }
      : { nodeId: node.id, type: "choice", options: node.options.map((option) => ({ ...option })) };
  }

  setAutoAdvance(enabled: boolean): DialogueView | null { this.auto = enabled; return this.current(); }

  advance(): DialogueView | null {
    const node = this.getNode(this.nodeId);
    if (node.type !== "line") return this.current();
    this.move(node.next);
    return this.current();
  }

  skip(): DialogueView | null {
    // Skipping is still a graph transition; the newly returned line owns its effects.
    return this.advance();
  }

  choose(optionId: string): DialogueView | null {
    const node = this.getNode(this.nodeId);
    if (node.type !== "choice") return this.current();
    const option = node.options.find((candidate) => candidate.id === optionId);
    if (!option) throw new Error(`Unknown choice: ${optionId}`);
    this.move(option.next);
    return this.current();
  }

  private move(next: string): void { if (next === "end") { this.ended = true; return; } this.assertNode(next); this.nodeId = next; }
  private getNode(id: string): DialogueNode { const node = this.nodes.get(id); if (!node) throw new Error(`Unknown dialogue node: ${id}`); return node; }
  private assertNode(id: string): void { this.getNode(id); }
}
