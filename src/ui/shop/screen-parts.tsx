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
import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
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
  // Without a window (SSR, tests, no-JS) the final value is rendered; the browser effect below animates from 0.
  const [value, setValue] = useState<number>(() => (typeof window === "undefined" || prefersReducedMotion() ? to : 0));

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

/**
 * Rush state for the customer street. `key` changes whenever the rush starts or
 * ends, which remounts the lane so its CSS animations restart at the new speed.
 */
export interface CustomerRushState {
  key: number;
  active: boolean;
}

export interface CustomerStreetProps {
  /** True only when the forecast status is "planned". */
  available: boolean;
  totalCustomers: number;
  /** Forecast entries in display order; the index picks the figure colors. */
  byArchetype: ReadonlyArray<{ archetypeId: string; count: number }>;
  rush: CustomerRushState;
}

const MAX_STREET_FIGURES = 6;
const RUSH_COIN_COUNT = 3;

interface CustomerPalette {
  hair: string;
  skin: string;
  shirt: string;
  hat: string;
}

const CUSTOMER_PALETTES: readonly CustomerPalette[] = [
  { hair: "#2b2233", skin: "#f2c9a0", shirt: "#d9534f", hat: "🎩" },
  { hair: "#7a4a2a", skin: "#e8b48a", shirt: "#2f7fbf", hat: "🧢" },
  { hair: "#c9a227", skin: "#f5d3b3", shirt: "#3f9e6b", hat: "👒" },
  { hair: "#5b3e9b", skin: "#d9a577", shirt: "#d68a2c", hat: "🧣" },
];
const FALLBACK_PALETTE: CustomerPalette = { hair: "#2b2233", skin: "#f2c9a0", shirt: "#888888", hat: "🎀" };

/*
 * Proposal (not implemented): the rush is invisible because the scene changes
 * right after "start service", so the 3 s rush never gets seen. Two options:
 *   A. Delay the scene change by about 1.2 s behind a short "営業中…" curtain
 *      that shows the rush using these same figures. Only the navigation timing
 *      changes; the domain result is already settled before the curtain.
 *   B. Show the rush on the next screen (day result opening) using the same
 *      figures, so the customers "come back" as the day's tally is revealed.
 * Either way the rush stays display only and the commit is unchanged.
 */

/**
 * Decorative queue of customers walking past the counter. Display only: the
 * figures are derived from the forecast and never feed back into any command.
 * Figures are deterministic (no random in render); colors follow byArchetype order.
 * Layout: an overlay band (see .shop-street in shop-screens.css), not flow content.
 */
export function CustomerStreet({ available, totalCustomers, byArchetype, rush }: CustomerStreetProps) {
  if (!available || totalCustomers <= 0) return null;
  const figureCount = Math.min(MAX_STREET_FIGURES, Math.floor(totalCustomers));
  const variants: number[] = [];
  byArchetype.forEach((entry, index) => {
    for (let k = 0; k < entry.count && variants.length < figureCount; k++) variants.push(index);
  });
  while (variants.length < figureCount) variants.push(0);

  const figures = variants.map((variantIndex, slot) => {
    const palette = CUSTOMER_PALETTES[variantIndex % CUSTOMER_PALETTES.length] ?? FALLBACK_PALETTE;
    // Queue slots stand to the right of the counter; the stagger keeps arrivals spread out.
    const style = {
      "--stop": `${30 + slot * 8}cqw`,
      animationDelay: `${-slot * 1.3}s`,
    } as CSSProperties;
    return (
      <div key={slot} className="shop-street__figure" style={style}>
        <span className="shop-street__bubble">🍜</span>
        <span className="shop-street__heart">♥</span>
        <span className="shop-street__body">
          <span className="shop-street__hat">{palette.hat}</span>
          <span className="shop-street__head" style={{ background: palette.skin }}>
            <span className="shop-street__hair" style={{ background: palette.hair }} />
          </span>
          <span className="shop-street__shirt" style={{ background: palette.shirt }} />
        </span>
      </div>
    );
  });

  const coins = Array.from({ length: RUSH_COIN_COUNT }, (_, index) => (
    <span key={index} className="shop-street__coin" style={{ left: `${18 + index * 4}cqw`, animationDelay: `${index * 0.3}s` }}>●</span>
  ));

  return (
    <div className={`shop-street${rush.active ? " shop-street--rush" : ""}`} aria-hidden="true">
      <div className="shop-street__counter" />
      <div key={rush.key} className="shop-street__lane">
        {figures}
        {rush.active && coins}
      </div>
    </div>
  );
}
