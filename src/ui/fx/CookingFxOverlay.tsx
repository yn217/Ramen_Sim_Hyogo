import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { efxUrl } from "./fx-assets.js";
import { useFxEvents, type FxEvent } from "./fx-bus.js";
import { SpriteStrip } from "./SpriteStrip.js";

/**
 * Cooking effects (CFX catalogue, data/effects/ramen-cooking-effects.json) drawn as DOM sprite/CSS overlays over the kitchen stage,
 * driven by fx-bus events. Mounted over the whole 1920x1080 kitchen stage with pointer-events: none.
 * Purely decorative: nothing here reads or changes game state. Every instance removes itself when finished (or on a fallback timer).
 */

/** Bowl centre in design px (1920x1080 stage). */
const BOWL_X = 1090;
const BOWL_Y = 600;
/** Simultaneous effect instances; extra events beyond this are dropped. */
const MAX_INSTANCES = 8;
/** Spark offsets from the bowl centre, in design px (CSS variables consumed by the cfx-spark keyframes). */
const SPARK_OFFSETS: ReadonlyArray<readonly [number, number]> = [
  [-150, -110], [140, -130], [-110, 90], [120, 100], [0, -170], [-20, 150],
];
/** Three tiny dot offsets (design px, horizontal) for the portion pulse; they rise from the bowl centre. */
const PORTION_DOT_OFFSETS: ReadonlyArray<readonly [number, number]> = [[-30, 0], [0, 0], [30, 0]];

interface Item { key: number; ms: number; node: ReactNode }

/** Centres a square element of `width` design px on the bowl (margins, so CSS transforms stay free for animation). */
function centered(width: number): CSSProperties {
  return {
    left: `calc(var(--u) * ${BOWL_X})`,
    top: `calc(var(--u) * ${BOWL_Y})`,
    width: `calc(var(--u) * ${width})`,
    height: `calc(var(--u) * ${width})`,
    marginLeft: `calc(var(--u) * ${-width / 2})`,
    marginTop: `calc(var(--u) * ${-width / 2})`,
  };
}

/** Plays a finished-by-itself child and reports completion; a fallback timer guarantees removal. */
function Timed({ ms, onDone, children }: { ms: number; onDone: () => void; children: ReactNode }) {
  const doneRef = useRef(onDone);
  doneRef.current = onDone;
  useEffect(() => {
    const timer = window.setTimeout(() => doneRef.current(), ms);
    return () => window.clearTimeout(timer);
  }, [ms]);
  return <>{children}</>;
}

export function CookingFxOverlay({ reducedMotion }: { reducedMotion: boolean }) {
  const [items, setItems] = useState<Item[]>([]);
  const counter = useRef(0);

  const remove = useCallback((key: number) => {
    setItems((prev) => prev.filter((item) => item.key !== key));
  }, []);

  // Reduced motion renders nothing, so drop anything still queued.
  useEffect(() => {
    if (reducedMotion) setItems([]);
  }, [reducedMotion]);

  const nextKey = (): number => {
    counter.current += 1;
    return counter.current;
  };

  /** A sprite strip (FX002..FX008) centred on the bowl. */
  const sprite = (id: string, width: number, fps: number, ms = 1600): Item => {
    const key = nextKey();
    return {
      key,
      ms,
      node: (
        <SpriteStrip
          id={id}
          fps={fps}
          size={`calc(var(--u) * ${width})`}
          style={centered(width)}
          reducedMotion={false}
          onDone={() => remove(key)}
        />
      ),
    };
  };

  /** A single EFX expression image centred on the bowl; null when the asset is not bundled. */
  const image = (efxId: string, className: string, width: number, ms: number): Item | null => {
    const url = efxUrl(efxId);
    if (!url) return null;
    const key = nextKey();
    return {
      key,
      ms,
      node: <img className={`cfx-part ${className}`} src={url} alt="" draggable={false} style={centered(width)} />,
    };
  };

  /** A CSS-only layer (flash, glow, sweep) centred on the bowl. */
  const layer = (className: string, width: number, ms: number): Item => {
    const key = nextKey();
    return { key, ms, node: <div className={`cfx-part ${className}`} style={centered(width)} /> };
  };

  /** Several EFX017 spark copies bursting outward from the bowl centre. */
  const sparks = (): Item | null => {
    const url = efxUrl("EFX017");
    if (!url) return null;
    const key = nextKey();
    return {
      key,
      ms: 1100,
      node: (
        <>
          {SPARK_OFFSETS.map(([dx, dy], index) => (
            <img
              key={index}
              className="cfx-part cfx-spark"
              src={url}
              alt=""
              draggable={false}
              style={{
                ...centered(120),
                animationDelay: `${index * 40}ms`,
                "--cfx-dx": `calc(var(--u) * ${dx})`,
                "--cfx-dy": `calc(var(--u) * ${dy})`,
              } as CSSProperties}
            />
          ))}
        </>
      ),
    };
  };

  /** A pulse ring plus three tiny rising dots at the bowl centre (CFX004 portion change). */
  const portion = (): Item => {
    const key = nextKey();
    return {
      key,
      ms: 760,
      node: (
        <>
          <div className="cfx-part cfx-portion-ring" style={centered(240)} />
          {PORTION_DOT_OFFSETS.map(([dx], index) => (
            <div
              key={index}
              className="cfx-part cfx-portion-dot"
              style={{
                ...centered(22),
                animationDelay: `${index * 110}ms`,
                "--cfx-dx": `calc(var(--u) * ${dx})`,
              } as CSSProperties}
            />
          ))}
        </>
      ),
    };
  };

  const buildItems = (event: FxEvent): Array<Item | null> => {
    switch (event.type) {
      case "vessel_changed":
        // CFX018: white burst, FX008 selection ring, and an overlay ring scaling out around the bowl (the canvas is untouched).
        return [layer("cfx-swap-burst", 640, 620), layer("cfx-swap-ring", 420, 760), sprite("FX008", 300, 16, 560)];
      case "history_navigated":
        // CFX019: undo sweeps counter-clockwise, redo clockwise.
        return [layer(event.direction === "undo" ? "cfx-history-undo" : "cfx-history-redo", 440, 900)];
      case "portion_changed":
        return [portion()];
      case "screen_changed":
        return [];
      case "topping_added":
        return [sprite("FX003", 360, 8), sprite("FX002", 440, 12)];
      case "drop_valid":
        return [sprite("FX008", 260, 16)];
      case "drop_invalid":
        return [layer("cfx-flash", 600, 480), image("EFX023", "cfx-pop", 240, 900)];
      case "technique_applied":
        return [sparks(), layer("cfx-glow", 640, 1150)];
      case "auto_arranged":
        return [layer("cfx-sweep", 640, 1250)];
      case "taste_confirmed":
        return [sprite("FX004", 480, 16)];
      default:
        return [];
    }
  };

  useFxEvents((event) => {
    if (reducedMotion) return;
    const built = buildItems(event).filter((item): item is Item => item !== null);
    if (built.length === 0) return;
    setItems((prev) => [...prev, ...built.slice(0, Math.max(0, MAX_INSTANCES - prev.length))]);
  });

  if (reducedMotion) return null;

  return (
    <div
      className="cfx-overlay"
      aria-hidden="true"
      style={{ position: "absolute", inset: 0, pointerEvents: "none", zIndex: 3 }}
    >
      {items.map((item) => (
        <Timed key={item.key} ms={item.ms} onDone={() => remove(item.key)}>
          {item.node}
        </Timed>
      ))}
    </div>
  );
}
