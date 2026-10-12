import type { JournalEntry, JournalKind } from "../../systems/journal/journal-service.js";

export interface JournalRowViewModel {
  id: string;
  kind: JournalKind;
  unlocked: boolean;
  title: string;
  body: string;
  tags: string[];
  discoveredDay: number | undefined;
  links: { kind: string; targetId: string; label: string }[];
}

export interface JournalViewModel {
  kinds: { kind: JournalKind; count: number; unlocked: number }[];
  rows: JournalRowViewModel[];
}

const KIND_ORDER: JournalKind[] = ["recipe", "ingredient", "technique", "region", "tip"];

/**
 * Pure projection of `JournalService.list` for the notebook screen. Locked entries already arrive masked
 * (undiscovered title key, no body/tags/links); this layer only resolves text and filters by kind.
 */
export function buildJournalViewModel(entries: readonly JournalEntry[], t: (key: string) => string, kind: JournalKind | "all" = "all"): JournalViewModel {
  const kinds = KIND_ORDER.map((k) => {
    const of = entries.filter((entry) => entry.kind === k);
    return { kind: k, count: of.length, unlocked: of.filter((entry) => entry.unlocked).length };
  }).filter((group) => group.count > 0);
  const rows = entries
    .filter((entry) => kind === "all" || entry.kind === kind)
    .map((entry): JournalRowViewModel => ({
      id: entry.id,
      kind: entry.kind,
      unlocked: entry.unlocked,
      title: t(entry.titleKey),
      body: entry.unlocked && entry.bodyKey ? t(entry.bodyKey) : "",
      tags: entry.unlocked ? [...entry.tags] : [],
      discoveredDay: entry.discoveredAtGameDay,
      links: entry.unlocked ? entry.relatedLinks.map((link) => ({ kind: link.kind, targetId: link.targetId, label: t(link.labelKey) })) : [],
    }));
  return { kinds, rows };
}
