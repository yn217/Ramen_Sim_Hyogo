/**
 * Shared pieces for the shop and day-result screens.
 *
 * The components hold no domain state. `useScreenSubmit` only tracks what is
 * in flight and the last rejection reason; every outcome comes from the
 * `ScreenSubmitResult` returned by `controller.submit`.
 *
 * Decorative effects (count-up, sparkle, feedback pop) are display only. They
 * never change what is submitted, and their final rendered text is the same
 * string the non-animated screen would render.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import type { ScreenSubmitResult, SceneActionView, SceneNoticeView, ShopScreenController } from "../screens/shop-screens.js";
import type { Translate } from "./use-translate.js";

const COUNT_UP_MS = 700;

function prefersReducedMotion(): boolean {
  return typeof window !== "undefined" && typeof window.matchMedia === "function"
    && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export interface ScreenSubmitState {
  /** Action currently awaiting controller.submit, or null. */
  pendingActionId: string | null;
  /** Rejection reason key of the last failed submit, or null. */
  errorKey: string | null;
  submit(actionId: string): void;
}

/**
 * Runs controller.submit for a button press. A second press while one is in
 * flight is ignored here (the controller also coalesces it). `onResult` gets
 * every settled result so the parent can navigate or re-read state.
 */
export function useScreenSubmit(
  controller: ShopScreenController,
  onResult: (result: ScreenSubmitResult) => void,
): ScreenSubmitState {
  const [pendingActionId, setPendingActionId] = useState<string | null>(null);
  const [errorKey, setErrorKey] = useState<string | null>(null);
  const inFlight = useRef(false);
  const mounted = useRef(false);

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  const submit = useCallback((actionId: string) => {
    if (inFlight.current) return;
    inFlight.current = true;
    setPendingActionId(actionId);
    setErrorKey(null);
    const run = async (): Promise<ScreenSubmitResult> => {
      try {
        return await controller.submit(actionId, undefined);
      } catch {
        return { ok: false, reasonKey: "screen.error.commandFailed" };
      }
    };
    void run().then((result) => {
      inFlight.current = false;
      if (!mounted.current) return;
      setPendingActionId(null);
      if (!result.ok) setErrorKey(result.reasonKey ?? "screen.error.commandFailed");
      onResult(result);
    });
  }, [controller, onResult]);

  return { pendingActionId, errorKey, submit };
}

/**
 * Eases a number from 0 up to `to` over ~700ms with requestAnimationFrame.
 * The last frame is exactly `to`, and `render(to)` is the same text the
 * static screen shows. Reduced motion renders the final value immediately.
 */
export function CountUp({ to, render }: { to: number; render: (value: number) => string }) {
  const [value, setValue] = useState<number>(() => (prefersReducedMotion() ? to : 0));

  useEffect(() => {
    if (prefersReducedMotion()) {
      setValue(to);
      return;
    }
    let frame = 0;
    const start = performance.now();
    setValue(0);
    const step = (now: number) => {
      const progress = Math.min(1, (now - start) / COUNT_UP_MS);
      if (progress >= 1) {
        setValue(to);
        return;
      }
      const eased = 1 - (1 - progress) ** 3;
      const current = to * eased;
      setValue(Number.isInteger(to) ? Math.round(current) : current);
      frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [to]);

  return <>{render(value)}</>;
}

/** Decorative coin sparkle. Absolutely positioned, so it causes no layout shift. */
export function Sparkle({ delayMs = 0 }: { delayMs?: number }) {
  return <span className="shop-fx-sparkle" aria-hidden="true" style={{ animationDelay: `${delayMs}ms` }} />;
}

export function NoticeList({ notices, t }: { notices: readonly SceneNoticeView[]; t: Translate }) {
  if (notices.length === 0) return null;
  return (
    <ul className="shop-screen__notices" role="status" aria-live="polite">
      {notices.map((notice) => (
        <li key={notice.key} className={`shop-screen__notice shop-screen__notice--${notice.severity}`}>
          {t(notice.key)}
        </li>
      ))}
    </ul>
  );
}

/** Pulse shown on the action whose submit just succeeded. `seq` replays the animation. */
export interface ActionFeedback {
  actionId: string;
  seq: number;
}

export interface ActionBarProps {
  sceneId: string;
  actions: readonly SceneActionView[];
  busy: boolean;
  pendingActionId: string | null;
  errorKey: string | null;
  t: Translate;
  onPress(actionId: string): void;
  feedback?: ActionFeedback | null;
}

/** Button row. Every button is a native <button>, so Tab/Enter/Space work. */
export function ActionBar({ sceneId, actions, busy, pendingActionId, errorKey, t, onPress, feedback }: ActionBarProps) {
  return (
    <div className="shop-screen__actions">
      {errorKey !== null && (
        <p className="shop-screen__error" role="alert">{t(errorKey)}</p>
      )}
      <ul className="shop-screen__action-list">
        {actions.map((action) => {
          const hintId = action.disabledReasonKey !== undefined && !action.enabled
            ? `${sceneId}-hint-${action.actionId.replace(/\./g, "-")}`
            : undefined;
          const isPending = pendingActionId === action.actionId;
          const showFeedback = feedback !== undefined && feedback !== null && feedback.actionId === action.actionId;
          return (
            <li key={action.actionId} className="shop-screen__action-item">
              <button
                type="button"
                className={`shop-screen__button${action.actionId.endsWith(".back") ? " shop-screen__button--secondary" : ""}`}
                disabled={busy || !action.enabled}
                aria-busy={isPending || undefined}
                aria-describedby={hintId}
                onClick={() => onPress(action.actionId)}
              >
                {t(action.labelKey)}
              </button>
              {showFeedback && (
                <>
                  <span key={`flash-${feedback.seq}`} className="shop-fx-flash" aria-hidden="true" />
                  <span key={`pop-${feedback.seq}`} className="shop-fx-pop" aria-hidden="true">+1</span>
                </>
              )}
              {hintId !== undefined && action.disabledReasonKey !== undefined && (
                <span id={hintId} className="shop-screen__hint">{t(action.disabledReasonKey)}</span>
              )}
            </li>
          );
        })}
      </ul>
      {busy && <p className="shop-screen__loading" role="status">{t("screen.loading")}</p>}
    </div>
  );
}
