import { useEffect, useState } from "react";
import { REWARD_STEP_MS, revealedCount, rewardEntries } from "./story-reward-reveal.js";
import type { StoryRewardSummary } from "../../screens/story-map-session.js";
import "./story-reward.css";

/** Flat inline icons for reward kinds that have no photo (techniques, money, ingredients without art). Provisional, not approved art. */
function RewardGlyph({ kind }: { kind: "ingredient" | "technique" | "money" }) {
  if (kind === "technique") return <svg viewBox="0 0 64 64" width="100%" height="100%" aria-hidden="true"><path d="M32 6l6 17 18 1-14 11 5 18-15-10-15 10 5-18L8 24l18-1z" fill="#e8a02a" stroke="#a8321f" strokeWidth="3" strokeLinejoin="round" /></svg>;
  if (kind === "money") return <svg viewBox="0 0 64 64" width="100%" height="100%" aria-hidden="true"><circle cx="32" cy="32" r="24" fill="#f2c466" stroke="#8a5a2d" strokeWidth="4" /><text x="32" y="42" textAnchor="middle" fontSize="28" fontWeight="700" fill="#8a5a2d">¥</text></svg>;
  return <svg viewBox="0 0 64 64" width="100%" height="100%" aria-hidden="true"><path d="M32 8c14 8 20 22 12 36-4 7-14 12-24 6C8 42 12 18 32 8z" fill="#9bc36a" stroke="#2f7a3a" strokeWidth="3" strokeLinejoin="round" /></svg>;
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
          return (
            <li key={key} className="story-reward__entry" data-kind={entry.kind} data-shown={index < shown} data-role="story.reward.entry">
              <span className="story-reward__icon" aria-hidden="true">{image ? <img src={image} alt="" draggable={false} /> : <RewardGlyph kind={entry.kind} />}</span>
              <span className="story-reward__kind">{entry.kind === "ingredient" ? labels.ingredient : entry.kind === "technique" ? labels.technique : labels.money}</span>
              <span className="story-reward__name">{entry.kind === "ingredient" ? itemName(entry.id) : entry.kind === "technique" ? techniqueName(entry.id) : `${entry.amount > 0 ? "+" : ""}${entry.amount}`}</span>
            </li>
          );
        })}
      </ul>
      <button type="button" className="story-reward__close" data-role="story.reward-close" onClick={(event) => { event.stopPropagation(); onClose(); }}>{labels.dismiss}</button>
    </div>
  );
}
