import { useState } from "react";
import { NineSliceFrame, SpriteButton } from "../primitives.js";
import { ConfirmDialog } from "./ConfirmDialog.js";
import { ModeCard } from "./ModeCard.js";
import { SettingsDialog, type TitleSettings } from "./SettingsDialog.js";
import type { TitleLocale, TitleT } from "./strings.js";
import "./title.css";

export interface TitleScreenProps {
  t: TitleT;
  locale: TitleLocale;
  reducedMotion: boolean;
  onSettingsChange: (next: TitleSettings) => void;
  hasStorySave: boolean;
  hasCookingSave: boolean;
  /** Parent routes these; this component holds only dialog UI state. */
  onStartStory: () => void;
  onContinueStory: () => void;
  onStartCooking: () => void;
  onContinueCooking: () => void;
  /**
   * Art not registered as of UI001-UI022: a title logo image and one illustration per mode card.
   * Supplying a part id replaces the React-text plate / the "art coming soon" placeholder.
   */
  logoPartId?: string | undefined;
  storyCardArtPartId?: string | undefined;
  cookingCardArtPartId?: string | undefined;
}

type Pending = null | "settings" | "story-overwrite" | "cooking-overwrite";

export function TitleScreen(p: TitleScreenProps) {
  const [pending, setPending] = useState<Pending>(null);
  const { t } = p;
  const nextLocale: TitleLocale = p.locale === "ja" ? "en" : "ja";
  return (
    <main className="title-screen" lang={p.locale} data-reduced-motion={p.reducedMotion}>
      <header className="title-header">
        {/* TODO(asset): no title logo image is registered; React text on window.namePlate stands in (logoPartId reserved). */}
        <NineSliceFrame role="window.namePlate" scale={0.2} width={820} height={190} className="title-plate">
          <h1 className="title-main">{t("title.main")}</h1>
          <p className="title-sub">{t("title.sub")}</p>
        </NineSliceFrame>
        <div className="title-tools">
          <SpriteButton role="button.action" variant="taste" width={220} label={nextLocale === "en" ? "English" : "日本語"} ariaLabel={t("title.language")} onPress={() => p.onSettingsChange({ locale: nextLocale, reducedMotion: p.reducedMotion })} />
          <SpriteButton role="button.action" variant="confirm" width={220} label={t("title.settings")} onPress={() => setPending("settings")} />
        </div>
      </header>
      <div className="title-cards">
        <ModeCard
          mode="story"
          heading={t("mode.story.heading")} description={t("mode.story.desc")}
          startLabel={t("mode.story.start")} continueLabel={t("mode.story.continue")}
          saveNote={t("mode.story.saveNote")} noSaveNote={t("mode.story.noSave")} artMissingLabel={t("mode.artMissing")}
          hasSave={p.hasStorySave} cardArtPartId={p.storyCardArtPartId}
          onStart={() => (p.hasStorySave ? setPending("story-overwrite") : p.onStartStory())}
          onContinue={p.onContinueStory}
        />
        <ModeCard
          mode="cooking"
          heading={t("mode.cooking.heading")} description={t("mode.cooking.desc")}
          startLabel={t("mode.cooking.start")} continueLabel={t("mode.cooking.continue")}
          saveNote={t("mode.cooking.saveNote")} noSaveNote={t("mode.cooking.noSave")} artMissingLabel={t("mode.artMissing")}
          hasSave={p.hasCookingSave} cardArtPartId={p.cookingCardArtPartId}
          onStart={() => (p.hasCookingSave ? setPending("cooking-overwrite") : p.onStartCooking())}
          onContinue={p.onContinueCooking}
        />
      </div>
      {pending === "settings" ? (
        <SettingsDialog t={t} value={{ locale: p.locale, reducedMotion: p.reducedMotion }} onCancel={() => setPending(null)} onApply={(next) => { p.onSettingsChange(next); setPending(null); }} />
      ) : null}
      {pending === "story-overwrite" || pending === "cooking-overwrite" ? (
        <ConfirmDialog t={t} onCancel={() => setPending(null)} onConfirm={() => { const was = pending; setPending(null); (was === "story-overwrite" ? p.onStartStory : p.onStartCooking)(); }} />
      ) : null}
    </main>
  );
}
