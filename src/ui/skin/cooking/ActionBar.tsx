import { SpriteButton, designWidth } from "../primitives.js";
import type { TFn } from "./strings.js";

export interface ActionBarProps {
  onTaste: () => void;
  onSave: () => void;
  onUndo: () => void;
  onRedo: () => void;
  canUndo?: boolean;
  canRedo?: boolean;
  /** Disables every button while a command is in flight. */
  busy?: boolean;
  t: TFn;
}

export function ActionBar({ onTaste, onSave, onUndo, onRedo, canUndo = true, canRedo = true, busy = false, t }: ActionBarProps) {
  return (
    <div role="toolbar" aria-label={t("cooking.action.bar")} className="skin-action-bar" style={{ display: "flex", alignItems: "center", gap: designWidth(14) }}>
      <SpriteButton role="button.nav" variant="prev" width={64} ariaLabel={t("cooking.action.undo")} disabled={busy || !canUndo} onPress={onUndo} />
      <SpriteButton role="button.nav" variant="next" width={64} ariaLabel={t("cooking.action.redo")} disabled={busy || !canRedo} onPress={onRedo} />
      <SpriteButton role="button.action" variant="taste" width={200} label={t("cooking.action.taste")} ariaLabel={t("cooking.action.taste")} disabled={busy} onPress={onTaste} />
      <SpriteButton role="button.action" variant="save" width={200} label={t("cooking.action.save")} ariaLabel={t("cooking.action.save")} disabled={busy} onPress={onSave} />
    </div>
  );
}
