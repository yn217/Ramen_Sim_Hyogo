import { useEffect, useState } from "react";
import { REWARD_STEP_MS, revealedCount, rewardEntries } from "./story-reward-reveal.js";
import type { StoryRewardSummary } from "../../screens/story-map-session.js";
import "./story-reward.css";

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
              <span className="story-reward__icon" aria-hidden="true">{image ? <img src={image} alt="" draggable={false} /> : entry.kind === "technique" ? "✦" : entry.kind === "money" ? "¥" : "◆"}</span>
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
