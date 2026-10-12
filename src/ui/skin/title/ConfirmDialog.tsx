import { DialogFrame } from "./DialogFrame.js";
import type { TitleStringKey, TitleT } from "./strings.js";

export interface ConfirmDialogProps {
  t: TitleT;
  /** Keys default to the overwrite confirmation ("前回の続きがあります。上書きしますか？"). */
  titleKey?: TitleStringKey;
  bodyKey?: TitleStringKey;
  confirmKey?: TitleStringKey;
  cancelKey?: TitleStringKey;
  onConfirm: () => void;
  onCancel: () => void;
}

/** Left (red) = cancel, right (teal) = confirm. Initial focus lands on confirm; Esc cancels. */
export function ConfirmDialog({ t, titleKey = "confirm.overwrite.title", bodyKey = "confirm.overwrite.body", confirmKey = "confirm.overwrite.ok", cancelKey = "confirm.overwrite.cancel", onConfirm, onCancel }: ConfirmDialogProps) {
  return (
    <DialogFrame
      titleId="title-confirm-title"
      title={t(titleKey)}
      body={<p>{t(bodyKey)}</p>}
      leftLabel={t(cancelKey)}
      rightLabel={t(confirmKey)}
      onLeft={onCancel}
      onRight={onConfirm}
    />
  );
}
