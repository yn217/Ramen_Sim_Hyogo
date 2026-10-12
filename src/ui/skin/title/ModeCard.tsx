import { NineSliceFrame, SkinImage, SpriteButton } from "../primitives.js";

type ActionVariant = "taste" | "save" | "confirm" | "explore";

export interface ModeCardProps {
  mode: "story" | "cooking";
  /** Already-translated texts (the parent owns t(key)). */
  heading: string;
  description: string;
  startLabel: string;
  continueLabel: string;
  /** e.g. "ストーリーとは別のセーブ". */
  saveNote: string;
  /** Appended to the note when there is no save to continue. */
  noSaveNote: string;
  /** Placeholder text shown while no card art is supplied. */
  artMissingLabel: string;
  hasSave: boolean;
  disabled?: boolean;
  onStart: () => void;
  onContinue: () => void;
  /** button.action variants (the icon is part of the artwork). */
  startVariant?: ActionVariant;
  continueVariant?: ActionVariant;
  /** Dedicated card illustration part id. None is registered yet: a labelled placeholder is shown instead. */
  cardArtPartId?: string | undefined;
}

/** Fixed design size so both mode cards are identical in size and weight. */
export const MODE_CARD_WIDTH = 760;
export const MODE_CARD_HEIGHT = 640;

export function ModeCard(p: ModeCardProps) {
  const off = p.disabled === true;
  return (
    <section className="title-mode-card" data-mode={p.mode} aria-labelledby={`mode-${p.mode}-h`}>
      <NineSliceFrame role="window.dialogue" scale={0.17} width={MODE_CARD_WIDTH} height={MODE_CARD_HEIGHT}>
        <div className="title-mode-inner">
          <h2 id={`mode-${p.mode}-h`} className="title-mode-heading">{p.heading}</h2>
          <div className="title-mode-art">
            {p.cardArtPartId ? <SkinImage partId={p.cardArtPartId} /> : <div className="title-mode-art-missing">{p.artMissingLabel}</div>}
          </div>
          <p className="title-mode-desc">{p.description}</p>
          <div className="title-mode-buttons">
            <SpriteButton role="button.action" variant={p.startVariant ?? (p.mode === "story" ? "explore" : "confirm")} width={330} label={p.startLabel} disabled={off} onPress={p.onStart} />
            <SpriteButton role="button.action" variant={p.continueVariant ?? "save"} width={330} label={p.continueLabel} disabled={off || !p.hasSave} onPress={p.onContinue} />
          </div>
          <p className="title-mode-note" data-has-save={p.hasSave}>{p.hasSave ? p.saveNote : `${p.saveNote} / ${p.noSaveNote}`}</p>
        </div>
      </NineSliceFrame>
    </section>
  );
}
