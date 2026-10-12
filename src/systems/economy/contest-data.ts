import { validateContestDefinition, type ContestDefinition } from "./contest-judge.js";

/** Reads contest rules from data (data/contests/contests.json) and validates each with the shared ContestJudge rules. */
export function loadContestDefinitions(source: unknown): Record<string, ContestDefinition> {
  const doc = source as { schemaVersion?: unknown; contests?: unknown } | null;
  if (!doc || doc.schemaVersion !== 1 || !Array.isArray(doc.contests)) throw new Error("invalid_contest_data");
  const result: Record<string, ContestDefinition> = {};
  for (const entry of doc.contests as ContestDefinition[]) {
    validateContestDefinition(entry);
    if (result[entry.id]) throw new Error(`duplicate_contest:${entry.id}`);
    result[entry.id] = entry;
  }
  return result;
}
