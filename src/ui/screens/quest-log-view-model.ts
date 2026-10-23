import { QuestService, type QuestDefinition, type QuestFacts, type QuestView } from "../../systems/quests/quest-service.js";

/** Minimal shape of data/events/story-events.json entries used for the quest log. */
export interface StoryEventLike {
  id: string;
  category: string;
  regionId?: string;
  titleKey: string;
  summaryKey: string;
  requiresCompleted: readonly string[];
}

export interface QuestRowViewModel {
  id: string;
  title: string;
  summary: string;
  status: QuestView["status"];
  progress: number;
  target: number;
  tracked: boolean;
  regionId: string | undefined;
}

export interface QuestLogViewModel {
  rows: QuestRowViewModel[];
  counts: { complete: number; available: number; locked: number; total: number };
  tracked: QuestRowViewModel | null;
}

/** One quest per story event; the prerequisite chain mirrors `requiresCompleted` (no new rules are invented). */
export function questsFromStoryEvents(events: readonly StoryEventLike[]): QuestDefinition[] {
  const known = new Set(events.map((event) => event.id));
  return events.map((event) => ({
    id: `quest.${event.id}`,
    titleKey: event.titleKey,
    descriptionKey: event.summaryKey,
    type: event.category === "main" ? "main" : event.category === "seasonal" ? "festival" : "regional",
    conditions: [{ kind: "eventComplete", eventId: event.id }],
    prerequisiteIds: event.requiresCompleted.filter((id) => known.has(id)).map((id) => `quest.${id}`),
  }));
}

export function buildQuestLogViewModel(
  events: readonly StoryEventLike[],
  facts: QuestFacts,
  t: (key: string) => string,
  trackedQuestId: string | null = null,
  /** Locked quests hide their text so undiscovered story is not spoiled. */
  lockedLabel = "???",
): QuestLogViewModel {
  const definitions = questsFromStoryEvents(events);
  const service = new QuestService(definitions);
  const tracked = service.track(trackedQuestId);
  return buildQuestLogViewModelFromViews(service.list(facts, tracked), t, lockedLabel);
}

/** Localize authoritative quest views from GameSession without recalculating progress in the UI. */
export function buildQuestLogViewModelFromViews(
  views: readonly QuestView[],
  t: (key: string) => string,
  lockedLabel = "???",
): QuestLogViewModel {
  const rows = views.map((view): QuestRowViewModel => {
    const hidden = view.status === "locked";
    return {
      id: view.id,
      title: hidden ? lockedLabel : t(view.titleKey),
      summary: hidden ? "" : t(view.descriptionKey),
      status: view.status,
      progress: view.progress,
      target: view.target,
      tracked: view.status === "active",
      regionId: view.regionId,
    };
  });
  const count = (status: QuestView["status"][]): number => rows.filter((row) => status.includes(row.status)).length;
  return {
    rows,
    counts: { complete: count(["complete"]), available: count(["available", "active"]), locked: count(["locked"]), total: rows.length },
    tracked: rows.find((row) => row.tracked) ?? null,
  };
}
