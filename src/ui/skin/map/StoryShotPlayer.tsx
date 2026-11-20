import { useEffect, useRef, useState, type CSSProperties } from "react";
import type { ShotSpec } from "./story-presentation.js";
import "./story-shots.css";

/**
 * Plays an event's shot list (Issue #94) inside the existing transition cover: one shot at a time, each with its own camera move
 * and optional caption. Display only — it never touches the conversation, the session or rewards; the transition owns timing
 * (it waits for the sum of shot durations) and skip.
 *
 * Visuals: `rough:<id>` renders an anonymous composition sketch (shapes only, labelled as a placeholder) so the timing and
 * readability can be reviewed before any CG exists. Any other id is treated as a CG asset id; with no delivered CG the shot
 * falls back to the same rough if one exists, otherwise to an empty dimmed frame. Placeholders are never final art.
 */
const cgFiles = import.meta.glob("../../../../assets/events/**/*.{png,webp,jpg}", { eager: true, query: "?url", import: "default" }) as Record<string, string>;
const cgUrl = (assetId: string): string | undefined => {
  const lower = assetId.toLowerCase();
  return Object.entries(cgFiles).find(([path]) => path.toLowerCase().includes(`/${lower}`))?.[1];
};

export function StoryShotPlayer({ shots, text, onCue }: { shots: readonly ShotSpec[]; text: (key: string) => string; onCue?: (cueId: string) => void }) {
  const [index, setIndex] = useState(0);
  const shot = shots[index];
  /** Last shot index whose cue was fired, so a re-run effect (StrictMode remount) never plays it twice. */
  const cuedRef = useRef(-1);

  useEffect(() => {
    if (!shot) return undefined;
    if (shot.soundCueId && cuedRef.current !== index) { cuedRef.current = index; onCue?.(shot.soundCueId); }
    if (index >= shots.length - 1) return undefined;
    const timer = window.setTimeout(() => setIndex((value) => value + 1), shot.durationMs);
    return () => window.clearTimeout(timer);
    // The shot list is fixed for one transition run.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index]);

  if (!shot) return null;
  const camera = shot.camera ?? {};
  const style = {
    "--shot-ms": `${shot.durationMs}ms`,
    "--scale-from": String(camera.scaleFrom ?? 1),
    "--scale-to": String(camera.scaleTo ?? camera.scaleFrom ?? 1),
    "--pan-x": `${camera.panX ?? 0}%`,
    "--pan-y": `${camera.panY ?? 0}%`,
  } as CSSProperties;
  const visual = shot.visual ?? "";
  const roughId = visual.startsWith("rough:") ? visual.slice(6) : undefined;
  const url = !roughId && visual ? cgUrl(visual) : undefined;

  return (
    <div className="story-shot" data-role="story.shot" data-shot={shot.id} data-phase={shot.phase} aria-hidden="true">
      <div className="story-shot__shake">
        <div key={shot.id} className="story-shot__frame" style={style}>
          {url ? <img className="story-shot__cg" src={url} alt="" draggable={false} /> : roughId ? <RoughComposition id={roughId} /> : <div className="story-shot__empty" />}
        </div>
      </div>
      {shot.captionKey ? <p key={`${shot.id}-caption`} className="story-shot__caption">{text(shot.captionKey)}</p> : null}
      {roughId ? <span className="story-shot__badge">{text("story.shot.rough_badge") || "layout rough"}</span> : null}
    </div>
  );
}

/** Anonymous layout sketches: silhouettes, props and motion lines only (no character likeness, no text in the art). */
function RoughComposition({ id }: { id: string }) {
  switch (id) {
    case "PRO002_stir":
      return <div className="rough rough--kitchen"><i className="rough-pot" /><i className="rough-steam" /><i className="rough-person rough-person--a" /><i className="rough-ladle rough-ladle--in-hand" /></div>;
    case "PRO002_fly":
      return <div className="rough rough--kitchen rough--tilt"><i className="rough-person rough-person--a rough-person--recoil" /><i className="rough-ladle rough-ladle--flying" /><i className="rough-motion rough-motion--ladle" /><i className="rough-pot" /></div>;
    case "PRO002_land":
      return <div className="rough rough--kitchen"><i className="rough-bowl" /><i className="rough-ladle rough-ladle--landing" /><i className="rough-person rough-person--a" /><i className="rough-person rough-person--b" /><i className="rough-sparkle" /></div>;
    case "AW002_table":
      return <div className="rough rough--harbor"><i className="rough-table" /><i className="rough-octopus" /><i className="rough-person rough-person--a rough-person--lean" /><i className="rough-person rough-person--b" /></div>;
    case "AW002_grab":
      return <div className="rough rough--harbor rough--tilt"><i className="rough-table" /><i className="rough-octopus" /><i className="rough-tentacle" /><i className="rough-glove" /><i className="rough-person rough-person--a rough-person--pulled" /><i className="rough-motion rough-motion--pull" /></div>;
    case "AW002_react":
      return <div className="rough rough--harbor"><i className="rough-table" /><i className="rough-octopus" /><i className="rough-glove rough-glove--held" /><i className="rough-person rough-person--a" /><i className="rough-person rough-person--b rough-person--reach" /></div>;
    default:
      return <div className="story-shot__empty" />;
  }
}
