/**
 * UI01 DialogPanel: the presentation of one dialogue line, its choices, and the
 * advance and skip buttons.
 *
 * Ownership:
 * - DialogueRunner (domain) owns the line sequence and branching. This panel only
 *   shows the `line` and `choices` it is given.
 * - The panel's own state is the number of characters already revealed for the current
 *   line. It is presentation only. It resets when `lineId` changes.
 *
 * Callbacks always carry `lineId`. A late click for a line that is no longer current can
 * then be discarded by the caller.
 *
 * Input rules:
 * - Advancing is done only with the Next button, the Skip button, or a choice button.
 *   A click on the text does not advance, so it never conflicts with a drag in InputManager.
 * - While text is revealing, Next completes the reveal and does not call onAdvance.
 * - Choices appear after the reveal finishes. Focus moves to the first enabled choice once per line.
 * - `pointerMode: "passthrough"` gives `pointer-events: none` to the panel and its text, so the
 *   scene behind keeps receiving clicks. Only the buttons stay clickable. Use it when this
 *   panel is pushed as a ModeStack overlay (pointer: "passthrough").
 *   A modal dialog should use "interactive" and be pushed with backdrop: "opaque".
 * - Reduced motion (the `reducedMotion` prop, or prefers-reduced-motion when the prop is
 *   omitted) shows the full text immediately.
 */
import { useEffect, useRef, useState, useSyncExternalStore, type JSX, type MouseEvent } from "react";
import type { PointerMode, SharedTranslate, TextParams } from "./Hud.js";

export interface DialogLine {
  /** Immutable id of the line. Callbacks and the reveal state are keyed by it. */
  readonly lineId: string;
  /** Speaker text key. Omit it for narration, which has no name plate. */
  readonly speakerKey?: string;
  readonly textKey: string;
  readonly textParams?: TextParams;
}

export interface DialogChoice {
  readonly id: string;
  readonly labelKey: string;
  readonly labelParams?: TextParams;
  readonly disabled?: boolean;
}

export interface DialogLabelKeys {
  readonly ariaLabel: string;
  readonly choices: string;
  readonly next: string;
  readonly skip: string;
}

/**
 * Default keys. `dialogue.skip` already exists in the locale ui.json. `dialogue.aria_label`,
 * `dialogue.choices_aria_label` and `dialogue.next` do not, and the caller's dictionary must define them.
 */
export const DEFAULT_DIALOG_LABEL_KEYS: DialogLabelKeys = {
  ariaLabel: "dialogue.aria_label",
  choices: "dialogue.choices_aria_label",
  next: "dialogue.next",
  skip: "dialogue.skip",
};

export const DEFAULT_CHARS_PER_SECOND = 40;

/** What the Next button does, given the panel state. Pure. */
export type AdvanceDecision = "complete_reveal" | "advance" | "none";

export function resolveAdvance(input: { readonly revealing: boolean; readonly hasChoices: boolean; readonly canAdvance: boolean }): AdvanceDecision {
  if (input.revealing) return "complete_reveal";
  if (input.hasChoices) return "none";
  return input.canAdvance ? "advance" : "none";
}

/**
 * True for the second and later clicks of a multi-click (event.detail > 1). Under reduced motion the
 * next line appears at once, so a double click would otherwise advance two lines. Keyboard
 * activation reports detail 0 and is never ignored.
 */
export function shouldIgnoreRepeatClick(detail: number): boolean {
  return detail > 1;
}

/** Length in user-perceived code points. Surrogate pairs are not split. */
export function countChars(text: string): number {
  return Array.from(text).length;
}

/** The first `count` code points of `text`. */
export function sliceChars(text: string, count: number): string {
  if (count <= 0) return "";
  return Array.from(text).slice(0, count).join("");
}

/** The code points of `text` after the first `count`. Used to reserve layout for unrevealed text. */
export function restChars(text: string, count: number): string {
  return Array.from(text).slice(Math.max(0, count)).join("");
}

/** Milliseconds between revealed characters for a given speed. Pure. */
export function revealIntervalMs(charsPerSecond: number): number {
  if (!Number.isFinite(charsPerSecond) || charsPerSecond <= 0) return 0;
  return Math.max(1, Math.round(1000 / charsPerSecond));
}

export interface DialogPanelProps {
  readonly t: SharedTranslate;
  readonly line: DialogLine | null;
  /** Shown after the reveal finishes. When non-empty, the Next button is hidden once the reveal is done. */
  readonly choices?: readonly DialogChoice[];
  /** False when the caller has no next line and no choices. Default true. */
  readonly canAdvance?: boolean;
  /** Default true. */
  readonly canSkip?: boolean;
  /** Overrides prefers-reduced-motion when set. */
  readonly reducedMotion?: boolean;
  readonly charsPerSecond?: number;
  readonly pointerMode?: PointerMode;
  readonly labelKeys?: Partial<DialogLabelKeys>;
  readonly className?: string;
  readonly onAdvance?: (lineId: string) => void;
  readonly onSkip?: (lineId: string) => void;
  readonly onChoose?: (lineId: string, choiceId: string) => void;
}

interface RevealState {
  readonly lineId: string;
  readonly shown: number;
}

export function DialogPanel(props: DialogPanelProps): JSX.Element | null {
  const { t, line, choices = [] } = props;
  const labels: DialogLabelKeys = { ...DEFAULT_DIALOG_LABEL_KEYS, ...props.labelKeys };
  const canAdvance = props.canAdvance ?? true;
  const canSkip = props.canSkip ?? true;
  const cps = props.charsPerSecond ?? DEFAULT_CHARS_PER_SECOND;
  const pointerMode: PointerMode = props.pointerMode ?? "interactive";
  const systemReducedMotion = usePrefersReducedMotion();
  const reducedMotion = props.reducedMotion ?? systemReducedMotion;

  const [reveal, setReveal] = useState<RevealState | null>(null);
  const choiceRefs = useRef<Map<string, HTMLButtonElement>>(new Map());
  const focusedLineRef = useRef<string | undefined>(undefined);
  const nextRef = useRef<HTMLButtonElement | null>(null);
  const sectionRef = useRef<HTMLElement | null>(null);
  /** Set when the user advanced or chose from inside the panel. The next line then takes focus back. */
  const restoreFocusRef = useRef(false);

  // Hooks must run on every render, so the null-line case is handled after the effects below.
  const lineId = line === null ? "" : line.lineId;
  const text = line === null ? "" : t(line.textKey, line.textParams);
  const total = countChars(text);
  const storedShown = reveal !== null && line !== null && reveal.lineId === lineId ? reveal.shown : 0;
  const shown = reducedMotion ? total : Math.min(storedShown, total);
  const revealing = line !== null && shown < total;
  const hasChoices = choices.length > 0;
  const showChoices = line !== null && hasChoices && !revealing;
  const showNext = revealing || !hasChoices;
  const nextEnabled = revealing || canAdvance;

  // Reveal one more character per timer tick. Reduced motion and completed lines do not schedule anything.
  useEffect(() => {
    if (!revealing) return;
    const interval = revealIntervalMs(cps);
    if (interval === 0) return;
    const timer = setTimeout(() => {
      setReveal({ lineId, shown: Math.min(total, shown + 1) });
    }, interval);
    return () => clearTimeout(timer);
  }, [lineId, revealing, shown, total, cps]);

  // Focus the first enabled choice once per line, after the reveal is done.
  useEffect(() => {
    if (!showChoices) return;
    if (focusedLineRef.current === lineId) return;
    const first = choices.find((choice) => choice.disabled !== true);
    if (!first) return;
    focusedLineRef.current = lineId;
    choiceRefs.current.get(first.id)?.focus();
  }, [lineId, showChoices, choices]);

  // A line that changed while the focus was inside the panel gets the focus back. Without
  // this, the unmounted choice button would drop focus to the document body.
  useEffect(() => {
    if (!restoreFocusRef.current) return;
    restoreFocusRef.current = false;
    if (showChoices) return;
    const next = nextRef.current;
    if (next && !next.disabled) {
      next.focus();
    } else {
      sectionRef.current?.focus();
    }
  }, [lineId, showChoices]);

  const onNext = (event: MouseEvent<HTMLButtonElement>): void => {
    if (shouldIgnoreRepeatClick(event.detail)) return;
    const decision = resolveAdvance({ revealing, hasChoices, canAdvance });
    if (decision === "complete_reveal") {
      setReveal({ lineId, shown: total });
    } else if (decision === "advance") {
      restoreFocusRef.current = true;
      props.onAdvance?.(lineId);
    }
  };

  if (line === null) return null;

  const classes = ["ui-dialog", props.className].filter((value): value is string => Boolean(value)).join(" ");
  const speakerText = line.speakerKey === undefined ? undefined : t(line.speakerKey);

  return (
    <section
      className={classes}
      aria-label={t(labels.ariaLabel)}
      data-pointer={pointerMode}
      data-revealing={revealing ? "true" : undefined}
      ref={sectionRef}
      tabIndex={-1}
    >
      <div className="ui-dialog__panel">
        {speakerText !== undefined && <p className="ui-dialog__speaker">{speakerText}</p>}
        <p className="ui-dialog__text" aria-hidden={revealing ? true : undefined}>
          {sliceChars(text, shown)}
          {revealing && <span className="ui-dialog__ghost">{restChars(text, shown)}</span>}
        </p>
        {revealing && <span className="ui-sr-only">{text}</span>}

        {showChoices && (
          <div className="ui-dialog__choices" role="group" aria-label={t(labels.choices)}>
            {choices.map((choice) => (
              <button
                key={choice.id}
                type="button"
                className="ui-dialog__choice"
                data-choice-id={choice.id}
                disabled={choice.disabled === true}
                ref={(node) => {
                  if (node) choiceRefs.current.set(choice.id, node);
                  else choiceRefs.current.delete(choice.id);
                }}
                onClick={(event) => {
                  if (choice.disabled === true) return;
                  if (shouldIgnoreRepeatClick(event.detail)) return;
                  restoreFocusRef.current = true;
                  props.onChoose?.(lineId, choice.id);
                }}
              >
                {t(choice.labelKey, choice.labelParams)}
              </button>
            ))}
          </div>
        )}

        <div className="ui-dialog__controls">
          {canSkip && (
            <button type="button" className="ui-dialog__button ui-dialog__button--skip" onClick={() => props.onSkip?.(lineId)}>
              {t(labels.skip)}
            </button>
          )}
          {showNext && (
            <button
              type="button"
              className="ui-dialog__button ui-dialog__button--next"
              disabled={!nextEnabled}
              ref={nextRef}
              onClick={onNext}
            >
              {t(labels.next)}
            </button>
          )}
        </div>
      </div>
    </section>
  );
}

function subscribeReducedMotion(onChange: () => void): () => void {
  const query = reducedMotionQuery();
  if (!query) return () => undefined;
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

function reducedMotionSnapshot(): boolean {
  return reducedMotionQuery()?.matches ?? false;
}

function reducedMotionServerSnapshot(): boolean {
  return false;
}

function reducedMotionQuery(): MediaQueryList | undefined {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") return undefined;
  return window.matchMedia("(prefers-reduced-motion: reduce)");
}

/** prefers-reduced-motion as a React value. Server rendering uses false. */
export function usePrefersReducedMotion(): boolean {
  return useSyncExternalStore(subscribeReducedMotion, reducedMotionSnapshot, reducedMotionServerSnapshot);
}
