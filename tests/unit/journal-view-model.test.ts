import { describe, expect, it } from "vitest";
import { buildJournalViewModel } from "../../src/ui/screens/journal-view-model.js";
import type { JournalEntry } from "../../src/systems/journal/journal-service.js";

const entry = (over: Partial<JournalEntry>): JournalEntry => ({ id: "e", kind: "ingredient", sourceId: "s", unlocked: true, titleKey: "t.k", tags: [], relatedLinks: [], ...over });
const t = (k: string): string => `T:${k}`;

describe("journal view model", () => {
  const entries = [
    entry({ id: "a", kind: "ingredient", unlocked: true, bodyKey: "b.a", tags: ["veg"], discoveredAtGameDay: 2, relatedLinks: [{ kind: "shop", targetId: "v", labelKey: "journal.link.shop" }] }),
    entry({ id: "b", kind: "ingredient", unlocked: false, titleKey: "journal.undiscovered" }),
    entry({ id: "c", kind: "region", unlocked: true, titleKey: "r.k" }),
  ];

  it("counts per kind and resolves text only for unlocked entries", () => {
    const vm = buildJournalViewModel(entries, t);
    expect(vm.kinds).toEqual([{ kind: "ingredient", count: 2, unlocked: 1 }, { kind: "region", count: 1, unlocked: 1 }]);
    const a = vm.rows.find((r) => r.id === "a")!;
    expect(a).toMatchObject({ title: "T:t.k", body: "T:b.a", tags: ["veg"], discoveredDay: 2 });
    expect(a.links).toEqual([{ kind: "shop", targetId: "v", label: "T:journal.link.shop" }]);
    const b = vm.rows.find((r) => r.id === "b")!;
    expect(b).toMatchObject({ title: "T:journal.undiscovered", body: "", tags: [], links: [] });
  });

  it("filters by kind", () => {
    expect(buildJournalViewModel(entries, t, "region").rows.map((r) => r.id)).toEqual(["c"]);
  });
});
