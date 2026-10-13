import type { PrototypeCatalogue, PrototypeIngredient } from "../../systems/cooking/prototype/index.js";

/**
 * Ingredient palette categories. Items are classified ONLY by the catalogue's `category` attribute (never by id or image
 * number). A category with `ready: false` has no cooking data / command yet: it is shown as "coming soon" and cannot be selected.
 */
export type PaletteCategoryId = "all" | "soup" | "noodle" | "seasoning" | "topping" | "aroma";

export interface PaletteCategoryDef {
  id: PaletteCategoryId;
  /** Catalogue `category` values that belong here; `all` means every category. */
  catalogCategories: readonly string[] | "all";
  ready: boolean;
}

export const PALETTE_CATEGORIES: readonly PaletteCategoryDef[] = [
  { id: "all", catalogCategories: "all", ready: true },
  { id: "soup", catalogCategories: ["broth_source"], ready: true },
  { id: "noodle", catalogCategories: ["noodle"], ready: true },
  { id: "seasoning", catalogCategories: ["seasoning"], ready: true },
  { id: "topping", catalogCategories: ["topping"], ready: true },
  { id: "aroma", catalogCategories: ["aroma_oil"], ready: false },
];

export const PALETTE_PAGE_SIZE = 9;

export function paletteItems(catalogue: PrototypeCatalogue, category: PaletteCategoryId): PrototypeIngredient[] {
  const def = PALETTE_CATEGORIES.find((candidate) => candidate.id === category);
  if (!def || !def.ready) return [];
  return catalogue.ingredients.filter((item) => def.catalogCategories === "all" || def.catalogCategories.includes(item.category));
}

export interface PalettePage<T> { items: T[]; page: number; pageCount: number }

/** 1-based page of at most 9 items (3x3); the page is clamped, and an empty list still has one empty page. */
export function paginate<T>(items: readonly T[], page: number, pageSize: number = PALETTE_PAGE_SIZE): PalettePage<T> {
  const pageCount = Math.max(1, Math.ceil(items.length / pageSize));
  const current = Math.min(pageCount, Math.max(1, Number.isFinite(page) ? Math.trunc(page) : 1));
  return { items: items.slice((current - 1) * pageSize, current * pageSize), page: current, pageCount };
}
