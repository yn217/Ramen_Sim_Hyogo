/** Version of the data envelope format read by DataLoader. */
export const GAME_DATA_SCHEMA_VERSION = 1 as const;

/** Recipe topping slot limit (AGENTS.md: 12 topping slots). */
export const TOPPING_SLOT_LIMIT = 12 as const;

export type DataIssueSeverity = "error" | "warning";

/** Machine-readable issue. `code` is stable; `message` is diagnostic English text for logs, never UI copy. */
export interface DataIssue {
  readonly code: string;
  readonly severity: DataIssueSeverity;
  readonly path: string;
  readonly message: string;
}

/** A static data record identified by a domain ID. Extra fields are validated by convention (see schema). */
export interface DataRecord {
  readonly id: string;
  readonly [field: string]: unknown;
}

export interface RecipeRecord extends DataRecord {
  /** Ordered slot list; `null` marks an empty slot. Its length is the slot count that is checked against the limit. */
  readonly slots?: readonly (string | null)[];
}

export interface EventRecord extends DataRecord {
  /** Event IDs that must be completed before this event. Used for cycle detection. */
  readonly requires?: readonly string[];
}

/** Fully parsed, semantically unchecked content bundle. Produced by DataLoader, checked by validateGameData. */
export interface GameDataBundle {
  readonly contentVersion: string;
  readonly toppingSlots: number;
  /** IDs from the asset manifest (ASSET01 owns the detailed metadata). */
  readonly assetIds: readonly string[];
  readonly ingredients: readonly DataRecord[];
  readonly techniques: readonly DataRecord[];
  readonly recipes: readonly RecipeRecord[];
  readonly events: readonly EventRecord[];
  /** Flattened dotted keys (e.g. "story.item.ingredient.noodles") to translated text. */
  readonly translations: {
    readonly ja: Readonly<Record<string, string>>;
    readonly en: Readonly<Record<string, string>>;
  };
}
