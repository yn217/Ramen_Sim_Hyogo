import { useState } from "react";
import { DialogFrame } from "./DialogFrame.js";
import type { TitleLocale, TitleT } from "./strings.js";

export interface TitleSettings { locale: TitleLocale; reducedMotion: boolean }

export interface SettingsDialogProps {
  t: TitleT;
  value: TitleSettings;
  /** Called with the draft only when Apply is pressed. */
  onApply: (next: TitleSettings) => void;
  onCancel: () => void;
}

export function SettingsDialog({ t, value, onApply, onCancel }: SettingsDialogProps) {
  const [draft, setDraft] = useState<TitleSettings>(value);
  const locales: TitleLocale[] = ["ja", "en"];
  return (
    <DialogFrame
      titleId="title-settings-title"
      title={t("settings.title")}
      body={
        <div className="title-settings-body">
          <fieldset className="title-settings-field">
            <legend>{t("settings.language")}</legend>
            {locales.map((l) => (
              <label key={l}>
                <input type="radio" name="title-locale" checked={draft.locale === l} onChange={() => setDraft({ ...draft, locale: l })} />
                {t(l === "ja" ? "settings.lang.ja" : "settings.lang.en")}
              </label>
            ))}
          </fieldset>
          <label className="title-settings-field">
            <input type="checkbox" checked={draft.reducedMotion} onChange={(e) => setDraft({ ...draft, reducedMotion: e.target.checked })} />
            {t("settings.reducedMotion")}
          </label>
        </div>
      }
      leftLabel={t("settings.cancel")}
      rightLabel={t("settings.apply")}
      onLeft={onCancel}
      onRight={() => onApply(draft)}
    />
  );
}
