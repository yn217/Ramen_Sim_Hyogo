/**
 * UI01 Hud: a read-only status strip (money, date, phase, fame, reputation).
 *
 * The component keeps no state and does not own any domain value. The caller
 * passes values read from the domain (for example money from Inventory) and
 * text keys. Text is always resolved through the caller's `t`, so no Japanese or
 * English literal appears here.
 *
 * Pointer: the Hud is display-only, so it defaults to `pointerMode: "passthrough"`
 * and sets `pointer-events: none` on its root (see shared.css). Use "interactive"
 * only when the Hud itself has controls.
 */

import type { JSX } from "react";

export type TextParams =Readonly<Record<string, string | number>>;

/** Translator shape shared by all components in src/ui/shared. */
export type SharedTranslate = (key: string, params?: TextParams) => string;

/** A key with parameters. Callers build these from domain values; the Hud does not interpret them. */
export interface TextRef {
  readonly key: string;
  readonly params?: TextParams;
}

/**
 * How a component participates in pointer input.
 * - "interactive": the element and its children receive pointer events.
 * - "passthrough": the element and its non-control descendants have `pointer-events: none`,
 *   so the scene underneath keeps receiving clicks. Controls inside it stay clickable.
 */
export type PointerMode = "interactive" | "passthrough";

export interface HudLabelKeys {
  readonly ariaLabel: string;
  readonly money: string;
  readonly moneyValue: string;
  readonly date: string;
  readonly phase: string;
  readonly fame: string;
  readonly reputation: string;
}

/**
 * Default keys. The money, fame and reputation keys already exist in the locales
 * shop.json and shop-screen.json. `hud.aria_label`, `hud.date.label` and `hud.phase.label` do not
 * exist yet, so the caller's dictionary must define them.
 */
export const DEFAULT_HUD_LABEL_KEYS: HudLabelKeys = {
  ariaLabel: "hud.aria_label",
  money: "shop.money.label",
  moneyValue: "shop.money.value",
  date: "hud.date.label",
  phase: "hud.phase.label",
  fame: "shop.fame.label",
  reputation: "shop.reputation.label",
};

export interface HudProps {
  readonly t: SharedTranslate;
  /** Current money, read from Inventory by the caller. Not copied into Hud state. */
  readonly money: number;
  /** Date as a text key, for example a formatted game date built by the caller. */
  readonly date: TextRef;
  /** Phase as a text key, for example one per DayPhase value mapped by the caller. */
  readonly phase: TextRef;
  readonly fame: number;
  readonly reputation: number;
  readonly labelKeys?: Partial<HudLabelKeys>;
  readonly formatNumber?: (value: number) => string;
  readonly pointerMode?: PointerMode;
  readonly className?: string;
}

export function Hud(props: HudProps): JSX.Element {
  const { t, money, date, phase, fame, reputation, className } = props;
  const labels: HudLabelKeys = { ...DEFAULT_HUD_LABEL_KEYS, ...props.labelKeys };
  const format = props.formatNumber ?? defaultFormatNumber;
  const pointerMode: PointerMode = props.pointerMode ?? "passthrough";
  const classes = ["ui-hud", className].filter((value): value is string => Boolean(value)).join(" ");

  return (
    <section className={classes} aria-label={t(labels.ariaLabel)} data-pointer={pointerMode}>
      <dl className="ui-hud__items">
        <div className="ui-hud__item" data-hud="money">
          <dt className="ui-hud__label">{t(labels.money)}</dt>
          <dd className="ui-hud__value">{t(labels.moneyValue, { amount: format(money) })}</dd>
        </div>
        <div className="ui-hud__item" data-hud="date">
          <dt className="ui-hud__label">{t(labels.date)}</dt>
          <dd className="ui-hud__value">{t(date.key, date.params)}</dd>
        </div>
        <div className="ui-hud__item" data-hud="phase">
          <dt className="ui-hud__label">{t(labels.phase)}</dt>
          <dd className="ui-hud__value">{t(phase.key, phase.params)}</dd>
        </div>
        <div className="ui-hud__item" data-hud="fame">
          <dt className="ui-hud__label">{t(labels.fame)}</dt>
          <dd className="ui-hud__value">{format(fame)}</dd>
        </div>
        <div className="ui-hud__item" data-hud="reputation">
          <dt className="ui-hud__label">{t(labels.reputation)}</dt>
          <dd className="ui-hud__value">{format(reputation)}</dd>
        </div>
      </dl>
    </section>
  );
}

function defaultFormatNumber(value: number): string {
  return String(value);
}
