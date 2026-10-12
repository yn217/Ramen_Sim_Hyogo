import { useRef, type DragEvent } from "react";
import { getRole, statePart, type StateSpriteRole } from "../skin-data.js";
import { SkinImage, designWidth, rectStyle } from "../primitives.js";
import type { TFn } from "./strings.js";

export interface IngredientCardProps {
  id: string;
  /** Already-localised display name. */
  name: string;
  /** Resolved image URL (e.g. assets/food/ingredients/ing001.png); a text placeholder is shown when absent. */
  imageSrc?: string;
  selected?: boolean;
  locked?: boolean;
  onSelect?: (id: string) => void;
  t: TFn;
  /** Design-pixel width at 1920x1080. */
  width?: number;
  amount?: string;
  className?: string;
  draggable?: boolean;
}

// Window and name-plate areas measured on ui007 (459x568).
const WINDOW = { x: 108, y: 132, w: 242, h: 232 };
const PLATE = { x: 78, y: 428, w: 316, h: 66 };

export function IngredientCard({ id, name, imageSrc, selected, locked, onSelect, t, width = 230, amount, className, draggable = false }: IngredientCardProps) {
  const dragged = useRef(false);
  const def = getRole("card.ingredient", "stateSprite") as StateSpriteRole;
  const state = locked ? "locked" : selected ? "selected" : "normal";
  return (
    <button
      type="button"
      className={`ingredient-card skin-ingredient-card ${locked ? "is-locked" : ""} ${className ?? ""}`}
      style={{ position: "relative", display: "inline-block", padding: 0, border: 0, background: "none", width: designWidth(width), cursor: locked ? "not-allowed" : "pointer" }}
      disabled={locked}
      aria-disabled={locked ? true : undefined}
      aria-pressed={locked ? undefined : !!selected}
      aria-label={locked ? `${name} (${t("cooking.ingredient.locked")})` : name}
      data-state={state}
      data-ingredient-id={id}
      draggable={draggable && !locked}
      onDragStart={(event) => {
        if (locked || !draggable) { event.preventDefault(); return; }
        dragged.current = true;
        event.dataTransfer.setData("application/x-ramen-ingredient", id);
        event.dataTransfer.effectAllowed = "copy";
      }}
      onDragEnd={() => {
        window.setTimeout(() => { dragged.current = false; }, 0);
      }}
      onClick={() => {
        if (dragged.current) { dragged.current = false; return; }
        if (!locked) onSelect?.(id);
      }}
    >
      <SkinImage partId={statePart(def, "card", state)} />
      <span style={{ ...rectStyle(WINDOW, def.size), display: "flex", alignItems: "center", justifyContent: "center", overflow: "hidden", opacity: locked ? 0.45 : 1 }}>
        {imageSrc ? <img src={imageSrc} alt="" draggable={false} style={{ maxWidth: "100%", maxHeight: "100%", objectFit: "contain" }} /> : <span data-missing-ingredient-image={id} style={{ fontSize: `calc(var(--u) * ${width * 0.06})`, color: "var(--skin-text)" }}>{name}</span>}
      </span>
      <span style={{ ...rectStyle(PLATE, def.size), display: "flex", alignItems: "center", justifyContent: "center", overflow: "hidden", fontWeight: 700, color: "var(--skin-text)", fontSize: `calc(var(--u) * ${Math.max(14, width * 0.085)})` }}>
        {locked ? t("cooking.ingredient.locked") : name}
      </span>
      {amount ? <small className="skin-ingredient-stock">{amount}</small> : null}
    </button>
  );
}
