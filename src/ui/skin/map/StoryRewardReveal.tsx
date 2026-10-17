import { useEffect, useLayoutEffect, useState, type CSSProperties } from "react";
import { REWARD_STEP_MS, revealedCount, rewardEntries } from "./story-reward-reveal.js";
import type { StoryRewardSummary } from "../../screens/story-map-session.js";
import "./story-reward.css";
import "../../fx/reward-fx.css";

/** Flat inline icons for reward kinds that have no photo (techniques, money, ingredients without art). Provisional, not approved art. */
function RewardGlyph({ kind }: { kind: "ingredient" | "technique" | "money" }) {
  if (kind === "technique") return <svg viewBox="0 0 64 64" width="100%" height="100%" aria-hidden="true"><path d="M32 6l6 17 18 1-14 11 5 18-15-10-15 10 5-18L8 24l18-1z" fill="#e8a02a" stroke="#a8321f" strokeWidth="3" strokeLinejoin="round" /></svg>;
  if (kind === "money") return <svg viewBox="0 0 64 64" width="100%" height="100%" aria-hidden="true"><circle cx="32" cy="32" r="24" fill="#f2c466" stroke="#8a5a2d" strokeWidth="4" /><text x="32" y="42" textAnchor="middle" fontSize="28" fontWeight="700" fill="#8a5a2d">¥</text></svg>;
  return <svg viewBox="0 0 64 64" width="100%" height="100%" aria-hidden="true"><path d="M32 8c14 8 20 22 12 36-4 7-14 12-24 6C8 42 12 18 32 8z" fill="#9bc36a" stroke="#2f7a3a" strokeWidth="3" strokeLinejoin="round" /></svg>;
}

const CONFETTI_COLORS = ["#f2c466", "#e8a02a", "#ff7a59", "#7fd1ae", "#9bc36a", "#fff3c4"];
const BURST_LIFE_MS = 1200;

/** Pure pseudo-random in [0, 1) from integers (no Math.random, so renders are deterministic). */
function unit(seed: number, index: number, salt: number): number {
  const x = Math.sin((seed * 73 + index * 17 + salt * 31 + 1) * 12.9898) * 43758.5453;
  return x - Math.floor(x);
}

/**
 * Decorative confetti/sparkle burst. Pointer-events are off and it unmounts itself after ~1.2s. Rendered only when motion is allowed.
 * `spread` scales distance and count so entry bursts are smaller than the card-appearance burst.
 */
function RewardBurst({ seed, count, spread }: { seed: number; count: number; spread: number }) {
  const [done, setDone] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setDone(true), BURST_LIFE_MS);
    return () => clearTimeout(timer);
  }, []);
  if (done) return null;
  return (
    <span className="story-reward-fx" aria-hidden="true">
      {Array.from({ length: count }, (_, index) => {
        const angle = (index / count) * Math.PI * 2 + unit(seed, index, 1) * 0.5;
        const dist = (50 + unit(seed, index, 2) * 110) * spread;
        const dx = Math.cos(angle) * dist;
        const dy = Math.sin(angle) * dist - 30 * spread;
        const style = {
          "--dx": `calc(var(--u) * ${dx.toFixed(1)})`,
          "--dy": `calc(var(--u) * ${dy.toFixed(1)})`,
          "--rot": `${Math.round(unit(seed, index, 3) * 540 - 270)}deg`,
          "--delay": `${(unit(seed, index, 4) * 0.12).toFixed(3)}s`,
          "--dur": `${(0.85 + unit(seed, index, 5) * 0.15).toFixed(3)}s`,
          "--size": `${(7 + unit(seed, index, 6) * 8).toFixed(1)}`,
          background: CONFETTI_COLORS[Math.floor(unit(seed, index, 7) * CONFETTI_COLORS.length)],
        } as CSSProperties;
        const shape = unit(seed, index, 8) < 0.35 ? " story-reward-fx__p--round" : unit(seed, index, 9) < 0.3 ? " story-reward-fx__p--spark" : "";
        return <span key={index} className={`story-reward-fx__p${shape}`} style={style} />;
      })}
    </span>
  );
}

/**
 * Count-up from 0 to `target` over ~600ms when `active` (the entry was revealed). Final value is exact; reduced motion or
 * inactive entries show the target immediately.
 */
function useCountUp(target: number, active: boolean, reduced: boolean, durationMs = 600): number {
  const [value, setValue] = useState(() => (reduced || !active ? target : 0));
  useLayoutEffect(() => {
    if (reduced || !active) {
      setValue(target);
      return undefined;
    }
    setValue(0);
    let frame = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / durationMs);
      const eased = 1 - Math.pow(1 - t, 3);
      setValue(t >= 1 ? target : Math.round(target * eased));
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [target, active, reduced, durationMs]);
  return value;
}

function MoneyAmount({ amount, active, reduced }: { amount: number; active: boolean; reduced: boolean }) {
  const value = useCountUp(amount, active, reduced);
  return <>{`${value > 0 ? "+" : ""}${value}`}</>;
}

export interface StoryRewardRevealProps {
  summary: StoryRewardSummary;
  reducedMotion: boolean;
  labels: { title: string; ingredient: string; technique: string; money: string; dismiss: string };
  itemName: (id: string) => string;
  techniqueName: (id: string) => string;
  /** Plain image URL for an ingredient, when art exists; otherwise a glyph is shown. */
  ingredientImage: (id: string) => string | undefined;
  onClose: () => void;
}

/**
 * Reward reveal (Issue #83): entries appear one by one with a small pop; clicking the card shows them all at once. It is shown
 * only after the session has already committed the reward, so closing, skipping or re-rendering can never change what was granted.
 */
export function StoryRewardReveal({ summary, reducedMotion, labels, itemName, techniqueName, ingredientImage, onClose }: StoryRewardRevealProps) {
  const entries = rewardEntries(summary);
  const [elapsed, setElapsed] = useState(0);
  const shown = revealedCount(entries.length, elapsed, reducedMotion);

  useEffect(() => {
    if (reducedMotion || shown >= entries.length) return undefined;
    const timer = setTimeout(() => setElapsed((value) => value + REWARD_STEP_MS), REWARD_STEP_MS);
    return () => clearTimeout(timer);
  }, [reducedMotion, shown, entries.length]);

  return (
    <div role="status" className="story-reward" data-role="story.reward" data-shown={shown} data-total={entries.length} onClick={() => setElapsed(entries.length * REWARD_STEP_MS)}>
      <strong className="story-reward__title">{labels.title}</strong>
      <ul className="story-reward__list">
        {entries.map((entry, index) => {
          const key = entry.kind === "money" ? "money" : `${entry.kind}:${entry.id}`;
          const image = entry.kind === "ingredient" ? ingredientImage(entry.id) : undefined;
          const isShown = index < shown;
          return (
            <li key={key} className="story-reward__entry" data-kind={entry.kind} data-shown={isShown} data-role="story.reward.entry">
              <span className="story-reward__icon" aria-hidden="true">{image ? <img src={image} alt="" draggable={false} /> : <RewardGlyph kind={entry.kind} />}</span>
              <span className="story-reward__kind">{entry.kind === "ingredient" ? labels.ingredient : entry.kind === "technique" ? labels.technique : labels.money}</span>
              <span className="story-reward__name">{entry.kind === "ingredient" ? itemName(entry.id) : entry.kind === "technique" ? techniqueName(entry.id) : <MoneyAmount amount={entry.amount} active={isShown} reduced={reducedMotion} />}</span>
            </li>
          );
        })}
      </ul>
      <button type="button" className="story-reward__close" data-role="story.reward-close" onClick={(event) => { event.stopPropagation(); onClose(); }}>{labels.dismiss}</button>
      {/* Decorative layers: keyed by reveal count so each reveal (and the card's first appearance) fires one burst. */}
      {!reducedMotion ? <RewardBurst key={`burst-${shown}`} seed={shown + 1} count={shown === 0 ? 24 : 10} spread={shown === 0 ? 1 : 0.55} /> : null}
    </div>
  );
}
