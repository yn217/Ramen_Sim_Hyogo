import { useEffect, useState, type CSSProperties } from "react";
import { fxStrip } from "./fx-assets.js";

/**
 * Plays one of the FX sprite strips/sheets as a DOM element (no Pixi). Display only, pointer-events: none.
 * `loop` repeats; otherwise it plays once and calls onDone. Reduced motion shows nothing (onDone fires immediately).
 */
export function SpriteStrip({ id, fps = 16, loop = false, size, style, className = "", reducedMotion = false, onDone }: {
  id: string; fps?: number; loop?: boolean; size: string; style?: CSSProperties; className?: string; reducedMotion?: boolean; onDone?: () => void;
}) {
  const strip = fxStrip(id);
  const [frame, setFrame] = useState(0);
  useEffect(() => {
    if (!strip || reducedMotion) { onDone?.(); return undefined; }
    let index = 0;
    const timer = window.setInterval(() => {
      index += 1;
      if (index >= strip.frames) {
        if (!loop) { window.clearInterval(timer); onDone?.(); return; }
        index = 0;
      }
      setFrame(index);
    }, 1000 / fps);
    return () => window.clearInterval(timer);
    // The strip identity is stable for an id; re-run only when the id/playback changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, fps, loop, reducedMotion]);
  if (!strip || reducedMotion) return null;
  const column = frame % strip.columns;
  const row = Math.floor(frame / strip.columns);
  return (
    <span aria-hidden="true" className={`fx-sprite-strip ${className}`} data-fx={id}
      style={{
        position: "absolute", width: size, height: size, pointerEvents: "none",
        backgroundImage: `url("${strip.url}")`, backgroundRepeat: "no-repeat",
        backgroundSize: `${strip.columns * 100}% ${strip.rows * 100}%`,
        backgroundPosition: `${strip.columns > 1 ? (column / (strip.columns - 1)) * 100 : 0}% ${strip.rows > 1 ? (row / (strip.rows - 1)) * 100 : 0}%`,
        ...style,
      }} />
  );
}
