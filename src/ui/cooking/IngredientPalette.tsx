import type { ReactNode } from "react";
import { CategoryChips } from "../skin/cooking/CategoryChips.js";
import { MockIngredientCard } from "./MockControls.js";
import type { TFn } from "../skin/cooking/strings.js";
import { PALETTE_CATEGORIES, paginate, type PaletteCategoryId } from "./palette-view-model.js";

export interface PaletteCardView {
  id: string;
  name: string;
  imageSrc?: string;
  amount: string;
  selected: boolean;
  locked: boolean;
  draggable: boolean;
  onSelect: () => void;
}

export interface IngredientPaletteProps {
  category: PaletteCategoryId;
  onCategory: (id: PaletteCategoryId) => void;
  page: number;
  onPage: (page: number) => void;
  /** Cards for the CURRENT category (already filtered by catalogue attribute); paging happens here. */
  cards: readonly PaletteCardView[];
  labels: { categories: Record<PaletteCategoryId, string>; notReady: string; ariaLabel: string; prev: string; next: string; selectIngredient: string };
  skinText: TFn;
  children?: ReactNode;
}

/** Category chips + 3x3 card page + pager. It owns no cooking state: selecting a card calls the supplied command. */
export function IngredientPalette({ category, onCategory, page, onPage, cards, labels, skinText, children }: IngredientPaletteProps) {
  const view = paginate(cards, page);
  const notReady = PALETTE_CATEGORIES.filter((def) => !def.ready).map((def) => def.id);
  const chipLabels = Object.fromEntries(PALETTE_CATEGORIES.map((def) => [def.id, def.ready ? labels.categories[def.id] : `${labels.categories[def.id]}
${labels.notReady}`]));
  return (
    <>
      <div className="ingredient-category-tabs">
        <CategoryChips
          selected={category}
          onSelect={(id) => onCategory(id as PaletteCategoryId)}
          labels={chipLabels}
          ids={PALETTE_CATEGORIES.map((def) => def.id)}
          disabledIds={notReady}
          ariaLabel={labels.ariaLabel}
          chipWidth={124} labelScale={0.125}
        />
      </div>
      <div className="ingredient-palette-panel">
        <div key={category} className="ingredient-card-grid" role="group" aria-label={labels.selectIngredient}>
          {view.items.map((card) => (
            <MockIngredientCard key={card.id} id={card.id} name={card.name} {...(card.imageSrc ? { imageSrc: card.imageSrc } : {})} amount={card.amount} draggable={card.draggable} selected={card.selected} locked={card.locked} lockedLabel={skinText("cooking.ingredient.locked")} onSelect={card.onSelect} />
          ))}
        </div>
      </div>
      <div className="palette-pager" role="group" aria-label={labels.ariaLabel}>
        <button type="button" className="secondary-button" disabled={view.page <= 1} onClick={() => onPage(view.page - 1)}>{labels.prev}</button>
        <span className="palette-page-indicator" aria-live="polite">{view.page}/{view.pageCount}</span>
        <button type="button" className="secondary-button" disabled={view.page >= view.pageCount} onClick={() => onPage(view.page + 1)}>{labels.next}</button>
      </div>
      {children}
    </>
  );
}
