import type { DialogueDefinition, DialogueNode } from "../dialogue/DialogueRunner.js";
import { qaError, qaWarning, type QaIssue } from "./issues.js";
import { lintEventGraph, lintRegionGating, type GraphEvent } from "./event-graph.js";

export interface StoryEventRecord extends GraphEvent {
  category?: string;
  dialogueId?: string;
  titleKey?: string;
  summaryKey?: string;
  rewards?: ReadonlyArray<{ kind: string; id?: string; amount?: number }>;
  assetCues?: readonly string[];
}

export type LocaleTable = Readonly<Record<string, string>>;

export interface StoryContentInput {
  initialEventId: string;
  events: readonly StoryEventRecord[];
  dialogues: readonly DialogueDefinition[];
  /** Valid speaker IDs. Callers must include `narrator` if narration lines are used. */
  speakerIds: ReadonlySet<string>;
  /** Character overlay asset IDs (CH...). */
  expressionAssetIds: ReadonlySet<string>;
  /** Decorative effect asset IDs (EFX...). */
  effectAssetIds: ReadonlySet<string>;
  /** EFX id -> CH ids the effect was authored against (expression-effects manifest `depends_on`). */
  effectExpressionDependencies?: ReadonlyMap<string, readonly string[]>;
  regionIds?: ReadonlySet<string>;
  ingredientIds?: ReadonlySet<string>;
  techniqueIds?: ReadonlySet<string>;
  assetCueIds?: ReadonlySet<string>;
  locales?: { en: LocaleTable; ja: LocaleTable };
}

const END = "end";
const KEY_PATTERN = /^[a-z][A-Za-z0-9_-]*(\.[A-Za-z0-9_-]+)+$/;
const KANA_OR_KANJI = /[぀-ヿ㐀-鿿]/;
const PLACEHOLDER = /\{[A-Za-z0-9_]+\}/g;

const successorsOf = (node: DialogueNode): string[] => (node.type === "line" ? [node.next] : node.options.map((option) => option.next));

function textKeyIssues(textKey: string, path: string, input: StoryContentInput): QaIssue[] {
  if (!input.locales) return [];
  const issues: QaIssue[] = [];
  for (const language of ["en", "ja"] as const) {
    if (!Object.hasOwn(input.locales[language], textKey)) issues.push(qaError("missing_translation", path, `${textKey} has no ${language} text`));
  }
  return issues;
}

/** Dialogue-graph checks: dangling targets, nodes that can never reach `end` (soft-lock), orphan nodes. */
function lintDialogue(dialogue: DialogueDefinition, input: StoryContentInput): QaIssue[] {
  const issues: QaIssue[] = [];
  const path = `dialogues[${dialogue.id}]`;
  const byId = new Map<string, DialogueNode>();
  for (const node of dialogue.nodes) {
    if (byId.has(node.id)) issues.push(qaError("duplicate_dialogue_node", `${path}.nodes[${node.id}]`, `node ${node.id} appears more than once`));
    byId.set(node.id, node);
  }
  if (!byId.has(dialogue.startNode)) issues.push(qaError("dialogue_start_missing", `${path}.startNode`, `start node ${dialogue.startNode} is not defined`));

  for (const node of dialogue.nodes) {
    const nodePath = `${path}.nodes[${node.id}]`;
    for (const target of successorsOf(node)) {
      if (target !== END && !byId.has(target)) issues.push(qaError("dialogue_dangling_target", nodePath, `target ${target} is not a node`));
    }
    if (node.type === "line") {
      if (!input.speakerIds.has(node.speakerId)) issues.push(qaError("unknown_speaker", nodePath, `speaker ${node.speakerId} is not declared`));
      if (node.expressionId !== undefined && !input.expressionAssetIds.has(node.expressionId)) issues.push(qaError("unknown_expression_asset", nodePath, `expression ${node.expressionId} is not a CH asset`));
      if (node.effectId !== undefined && !input.effectAssetIds.has(node.effectId)) issues.push(qaError("unknown_effect_asset", nodePath, `effect ${node.effectId} is not an EFX asset`));
      if (node.effectId !== undefined && node.expressionId === undefined) {
        issues.push(qaWarning("effect_without_expression", nodePath, `${node.effectId} has no character expression to attach to`));
      }
      if (node.effectId !== undefined && node.expressionId !== undefined) {
        const dependencies = input.effectExpressionDependencies?.get(node.effectId);
        if (dependencies && dependencies.length > 0 && !dependencies.includes(node.expressionId)) {
          issues.push(qaWarning("effect_expression_mismatch", nodePath, `${node.effectId} is authored for ${dependencies.join("|")} but the line shows ${node.expressionId}`));
        }
      }
      issues.push(...textKeyIssues(node.textKey, nodePath, input));
    } else {
      if (node.options.length === 0) issues.push(qaError("choice_without_options", nodePath, "choice node has no options"));
      const optionIds = new Set<string>();
      for (const option of node.options) {
        if (optionIds.has(option.id)) issues.push(qaError("duplicate_choice_option", nodePath, `option ${option.id} appears more than once`));
        optionIds.add(option.id);
        issues.push(...textKeyIssues(option.textKey, `${nodePath}.options[${option.id}]`, input));
      }
    }
  }

  // Soft-lock: every node must be able to reach `end`.
  const canEnd = new Set<string>();
  let changed = true;
  while (changed) {
    changed = false;
    for (const node of dialogue.nodes) {
      if (canEnd.has(node.id)) continue;
      if (successorsOf(node).some((target) => target === END || canEnd.has(target))) {
        canEnd.add(node.id);
        changed = true;
      }
    }
  }
  for (const node of dialogue.nodes) {
    if (!canEnd.has(node.id)) issues.push(qaError("dialogue_softlock", `${path}.nodes[${node.id}]`, `node ${node.id} can never reach end`));
  }

  // Orphans: nodes unreachable from the start node.
  const reached = new Set<string>();
  const stack = byId.has(dialogue.startNode) ? [dialogue.startNode] : [];
  while (stack.length > 0) {
    const id = stack.pop()!;
    if (reached.has(id) || !byId.has(id)) continue;
    reached.add(id);
    stack.push(...successorsOf(byId.get(id)!));
  }
  for (const node of dialogue.nodes) {
    if (!reached.has(node.id)) issues.push(qaWarning("dialogue_orphan_node", `${path}.nodes[${node.id}]`, `node ${node.id} is unreachable from ${dialogue.startNode}`));
  }
  return issues;
}

/** Locale checks for one en/ja pair: key format, key parity, placeholder parity, empty values, Japanese left in English. */
export function lintLocalePair(en: LocaleTable, ja: LocaleTable, label = "locale"): QaIssue[] {
  const issues: QaIssue[] = [];
  for (const key of Object.keys(en)) {
    if (!KEY_PATTERN.test(key)) issues.push(qaError("invalid_locale_key", `${label}:${key}`, `key ${key} is not a dotted ASCII key`));
    if (!Object.hasOwn(ja, key)) issues.push(qaError("missing_ja_key", `${label}:${key}`, `ja is missing ${key}`));
    const value = en[key] ?? "";
    if (value.trim() === "") issues.push(qaError("empty_en_value", `${label}:${key}`, "English value is empty"));
    if (KANA_OR_KANJI.test(value)) issues.push(qaError("japanese_in_en", `${label}:${key}`, "English value contains Japanese characters"));
  }
  for (const key of Object.keys(ja)) {
    if (!Object.hasOwn(en, key)) {
      issues.push(qaError("missing_en_key", `${label}:${key}`, `en is missing ${key}`));
      continue;
    }
    const jaValue = ja[key] ?? "";
    if (jaValue.trim() === "") {
      issues.push(qaError("empty_ja_value", `${label}:${key}`, "Japanese value is empty"));
      continue;
    }
    const enPlaceholders = [...(en[key] ?? "").matchAll(PLACEHOLDER)].map((match) => match[0]).sort().join(",");
    const jaPlaceholders = [...jaValue.matchAll(PLACEHOLDER)].map((match) => match[0]).sort().join(",");
    if (enPlaceholders !== jaPlaceholders) issues.push(qaError("placeholder_mismatch", `${label}:${key}`, `placeholders differ: en[${enPlaceholders}] ja[${jaPlaceholders}]`));
  }
  return issues;
}

/** Full story-content lint: references, dialogue soft-locks, event graph, locales. */
export function lintStoryContent(input: StoryContentInput): QaIssue[] {
  const issues: QaIssue[] = [];
  const dialogueById = new Map<string, DialogueDefinition>();
  for (const dialogue of input.dialogues) {
    if (dialogueById.has(dialogue.id)) issues.push(qaError("duplicate_dialogue_id", `dialogues[${dialogue.id}]`, `dialogue id ${dialogue.id} appears more than once`));
    dialogueById.set(dialogue.id, dialogue);
  }
  const referencedDialogues = new Set<string>();
  for (const event of input.events) {
    const path = `events[${event.id}]`;
    if (event.dialogueId !== undefined) {
      referencedDialogues.add(event.dialogueId);
      const dialogue = dialogueById.get(event.dialogueId);
      if (!dialogue) issues.push(qaError("unknown_event_dialogue", path, `dialogue ${event.dialogueId} is not defined`));
      else if (dialogue.eventId !== event.id) issues.push(qaError("dialogue_event_backlink_mismatch", path, `dialogue ${dialogue.id} points to ${dialogue.eventId}`));
    }
    if (input.regionIds && event.regionId !== undefined && !input.regionIds.has(event.regionId)) issues.push(qaError("unknown_region", path, `region ${event.regionId} is not defined`));
    for (const reward of event.rewards ?? []) {
      if (reward.kind === "unlockIngredient" && input.ingredientIds && !input.ingredientIds.has(reward.id ?? "")) issues.push(qaError("unknown_reward_ingredient", path, `ingredient ${reward.id} is not defined`));
      if (reward.kind === "unlockTechnique" && input.techniqueIds && !input.techniqueIds.has(reward.id ?? "")) issues.push(qaError("unknown_reward_technique", path, `technique ${reward.id} is not defined`));
      if (reward.kind === "money" && (!Number.isFinite(reward.amount) || (reward.amount ?? 0) < 0)) issues.push(qaError("invalid_reward_amount", path, "money reward must be a finite non-negative number"));
    }
    for (const cue of event.assetCues ?? []) {
      if (input.assetCueIds && !input.assetCueIds.has(cue)) issues.push(qaError("unknown_asset_cue", path, `asset cue ${cue} is not in the asset manifest`));
    }
    for (const key of [event.titleKey, event.summaryKey]) {
      if (key !== undefined) issues.push(...textKeyIssues(key, path, input));
    }
  }
  for (const dialogue of input.dialogues) {
    if (!referencedDialogues.has(dialogue.id)) issues.push(qaWarning("dialogue_unreferenced", `dialogues[${dialogue.id}]`, "no event references this dialogue"));
    issues.push(...lintDialogue(dialogue, input));
  }
  issues.push(...lintEventGraph(input.events, input.initialEventId));
  if (input.locales) issues.push(...lintLocalePair(input.locales.en, input.locales.ja, "story"));
  return issues;
}

/** Region-gating pass; shared and terminal IDs are project decisions, so they are passed in. */
export function lintStoryRegionGating(
  events: readonly StoryEventRecord[],
  options: { sharedEventIds: ReadonlySet<string>; terminalEventIds: readonly string[] },
): QaIssue[] {
  return lintRegionGating(events, options);
}

/** Effect manifest checks: EFX identity, reduced-motion fallback, anchor names, CH dependencies. */
export interface EffectManifestEntry {
  id: string;
  static_fallback?: unknown;
  animation?: { frame_count?: unknown };
  attachment?: { anchor_type?: unknown };
  depends_on?: readonly string[];
}

/** Anchor names supported by AnchorResolver (src/systems/animation/anchors/anchor-resolver.ts). */
export const SUPPORTED_EMOTION_ANCHORS: readonly string[] = ["head_top", "temple_left", "temple_right", "eye_corners", "around_head", "shoulder_right", "dish_top"];

export function lintEffectManifest(entries: readonly EffectManifestEntry[], assetIds: ReadonlySet<string>): QaIssue[] {
  const issues: QaIssue[] = [];
  const seen = new Set<string>();
  for (const entry of entries) {
    const path = `effects[${entry.id}]`;
    if (!/^EFX\d{3}$/.test(entry.id)) issues.push(qaError("invalid_effect_id", path, "effect id must match EFX###"));
    if (seen.has(entry.id)) issues.push(qaError("duplicate_effect_id", path, "effect id appears more than once"));
    seen.add(entry.id);
    if (typeof entry.static_fallback !== "string" || entry.static_fallback.trim() === "") issues.push(qaError("missing_reduced_motion_fallback", path, "a static reduced-motion frame is required"));
    const frames = entry.animation?.frame_count;
    if (typeof frames !== "number" || !Number.isInteger(frames) || frames < 1) issues.push(qaError("invalid_frame_count", path, "frame_count must be a positive integer"));
    const anchor = entry.attachment?.anchor_type;
    if (typeof anchor !== "string" || !SUPPORTED_EMOTION_ANCHORS.includes(anchor)) issues.push(qaError("unknown_anchor", path, `anchor ${String(anchor)} is not supported`));
    for (const dependency of entry.depends_on ?? []) {
      if (!/^CH\d{3}$/.test(dependency)) issues.push(qaError("invalid_character_dependency", path, `${dependency} is not a CH asset id`));
      else if (!assetIds.has(dependency)) issues.push(qaError("unknown_character_dependency", path, `${dependency} is not in the asset manifest`));
    }
  }
  return issues;
}
