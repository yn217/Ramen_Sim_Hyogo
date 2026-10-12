import { qaError, qaWarning, type QaIssue } from "./issues.js";

/** Minimal event shape needed by graph checks; the real story-events.json satisfies it. */
export interface GraphEvent {
  id: string;
  regionId?: string;
  requiresCompleted?: readonly string[];
}

const requirementsOf = (event: GraphEvent): readonly string[] => event.requiresCompleted ?? [];

/** Transitive requirement closure of one event (excluding the event itself unless it is cyclic). */
export function requirementClosure(events: ReadonlyMap<string, GraphEvent>, eventId: string): Set<string> {
  const closure = new Set<string>();
  const stack = [...requirementsOf(events.get(eventId) ?? { id: eventId })];
  while (stack.length > 0) {
    const id = stack.pop()!;
    if (closure.has(id)) continue;
    closure.add(id);
    const event = events.get(id);
    if (event) stack.push(...requirementsOf(event));
  }
  return closure;
}

/** Returns one representative cycle per strongly-cyclic event (DFS with colour marking). */
export function findRequirementCycles(events: readonly GraphEvent[]): string[][] {
  const byId = new Map(events.map((event) => [event.id, event]));
  const state = new Map<string, "visiting" | "done">();
  const cycles: string[][] = [];
  const visit = (id: string, trail: string[]): void => {
    const current = state.get(id);
    if (current === "done") return;
    if (current === "visiting") {
      cycles.push([...trail.slice(trail.indexOf(id)), id]);
      return;
    }
    state.set(id, "visiting");
    const event = byId.get(id);
    for (const requirement of event ? requirementsOf(event) : []) visit(requirement, [...trail, id]);
    state.set(id, "done");
  };
  for (const event of events) visit(event.id, []);
  return cycles;
}

/**
 * Fixpoint: events whose requirements can all be satisfied starting from `completed`.
 * `eligible` lets callers restrict which events may complete in a given simulation step.
 */
export function completableEvents(
  events: readonly GraphEvent[],
  completed: ReadonlySet<string>,
  eligible: (event: GraphEvent) => boolean = () => true,
): Set<string> {
  const result = new Set(completed);
  let changed = true;
  while (changed) {
    changed = false;
    for (const event of events) {
      if (result.has(event.id) || !eligible(event)) continue;
      if (requirementsOf(event).every((requirement) => result.has(requirement))) {
        result.add(event.id);
        changed = true;
      }
    }
  }
  return result;
}

/**
 * Event-graph soft-lock checks: unknown requirement references, self-requirements, cycles,
 * events that can never complete from an empty save, and initial-event sanity.
 */
export function lintEventGraph(events: readonly GraphEvent[], initialEventId: string): QaIssue[] {
  const issues: QaIssue[] = [];
  const byId = new Map<string, GraphEvent>();
  for (const event of events) {
    if (byId.has(event.id)) issues.push(qaError("duplicate_event_id", `events[${event.id}]`, `event id ${event.id} appears more than once`));
    byId.set(event.id, event);
  }
  if (!byId.has(initialEventId)) issues.push(qaError("initial_event_missing", "initialEventId", `initial event ${initialEventId} is not defined`));
  if (byId.has(initialEventId) && requirementsOf(byId.get(initialEventId)!).length > 0) {
    issues.push(qaError("initial_event_has_requirements", `events[${initialEventId}]`, "the initial event must not require other events"));
  }
  for (const event of events) {
    for (const requirement of requirementsOf(event)) {
      const path = `events[${event.id}].requiresCompleted`;
      if (requirement === event.id) issues.push(qaError("event_self_requirement", path, `${event.id} requires itself`));
      else if (!byId.has(requirement)) issues.push(qaError("unknown_event_requirement", path, `unknown event ${requirement}`));
    }
  }
  for (const cycle of findRequirementCycles(events)) {
    issues.push(qaError("event_requirement_cycle", "events", `requirement cycle: ${cycle.join(" -> ")}`));
  }
  const validEvents = events.filter((event) => requirementsOf(event).every((requirement) => requirement === event.id || byId.has(requirement)));
  const reachable = completableEvents(validEvents, new Set());
  for (const event of events) {
    if (!reachable.has(event.id)) {
      issues.push(qaError("event_never_completable", `events[${event.id}]`, `${event.id} cannot be completed from an empty save (soft-lock)`));
    }
  }
  return issues;
}

/**
 * Region gating: a non-terminal event whose requirements cross into another region is an
 * ordering dependency. Progression-critical events may only depend across regions through the
 * terminal closure (the intentional all-regions gate). Optional cross-region links are warnings.
 */
export function lintRegionGating(
  events: readonly GraphEvent[],
  options: { sharedEventIds: ReadonlySet<string>; terminalEventIds: readonly string[] },
): QaIssue[] {
  const byId = new Map(events.map((event) => [event.id, event]));
  const terminal = new Set<string>();
  for (const id of options.terminalEventIds) {
    terminal.add(id);
    for (const dependency of requirementClosure(byId, id)) terminal.add(dependency);
  }
  const issues: QaIssue[] = [];
  for (const event of events) {
    if (options.sharedEventIds.has(event.id) || terminal.has(event.id) || !event.regionId) continue;
    const crossing = [...requirementClosure(byId, event.id)].filter((dependency) => {
      const dependent = byId.get(dependency);
      return dependent !== undefined && dependent.regionId !== undefined && dependent.regionId !== event.regionId && !options.sharedEventIds.has(dependency);
    });
    if (crossing.length > 0) {
      issues.push(qaWarning("optional_cross_region_requirement", `events[${event.id}]`, `${event.id} (${event.regionId}) depends on other regions: ${crossing.sort().join(", ")}`));
    }
  }
  return issues;
}

/** Plays the five-region visit order described by a permutation, returning completed events after each visit. */
export function simulateRegionVisits(
  events: readonly GraphEvent[],
  visitOrder: readonly string[],
  sharedEventIds: ReadonlySet<string>,
): { afterEachVisit: Set<string>[]; final: Set<string> } {
  let completed = completableEvents(events, new Set(), (event) => sharedEventIds.has(event.id));
  const afterEachVisit: Set<string>[] = [];
  for (const regionId of visitOrder) {
    completed = completableEvents(events, completed, (event) => event.regionId === regionId || sharedEventIds.has(event.id));
    afterEachVisit.push(new Set(completed));
  }
  return { afterEachVisit, final: completableEvents(events, completed) };
}

/** All permutations of a small list (regions: 5 gives 120). */
export function permutations<T>(items: readonly T[]): T[][] {
  if (items.length <= 1) return [[...items]];
  return items.flatMap((item, index) => permutations([...items.slice(0, index), ...items.slice(index + 1)]).map((rest) => [item, ...rest]));
}
