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
/** Salt crystals (design px): [start x, start y above the bowl centre, delay ms]. Each falls into the bowl centre. */
const SALT_PARTICLES: ReadonlyArray<readonly [number, number, number]> = [
  [-96, -240, 0], [-60, -300, 60], [-22, -210, 130], [18, -280, 20], [54, -230, 180], [92, -310, 90], [-120, -190, 220],
  [126, -260, 150], [-40, -330, 240], [30, -200, 40], [70, -270, 200], [-80, -250, 110], [10, -300, 260], [110, -220, 30],
];
/** Clarity bubbles: [horizontal offset in design px, delay ms]. */
const CLARITY_BUBBLES: ReadonlyArray<readonly [number, number]> = [[-70, 0], [-20, 200], [30, 120], [65, 320], [-45, 460]];

interface Item { key: number; ms: number; node: ReactNode }

/** Centres a `width` x `height` design-px box on the bowl (margins, so CSS transforms stay free for animation). */
function centeredBox(width: number, height: number): CSSProperties {
  return {
    left: `calc(var(--u) * ${BOWL_X})`,
    top: `calc(var(--u) * ${BOWL_Y})`,
    width: `calc(var(--u) * ${width})`,
    height: `calc(var(--u) * ${height})`,
    marginLeft: `calc(var(--u) * ${-width / 2})`,
    marginTop: `calc(var(--u) * ${-height / 2})`,
  };
}

/** Centres a square element of `width` design px on the bowl. */
function centered(width: number): CSSProperties {
  return centeredBox(width, width);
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

/** Mounts its child only after `ms`, so a follow-up sprite starts when its moment arrives rather than immediately. */
function Delayed({ ms, children }: { ms: number; children: ReactNode }) {
  const [shown, setShown] = useState(ms <= 0);
  useEffect(() => {
    if (shown) return undefined;
    const timer = window.setTimeout(() => setShown(true), ms);
    return () => window.clearTimeout(timer);
  }, [ms, shown]);
  return shown ? <>{children}</> : null;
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

  /** A sprite strip centred on the bowl that starts only after `delayMs` (for a follow-up sparkle). */
  const delayedSprite = (id: string, width: number, fps: number, delayMs: number, ms: number): Item => {
    const key = nextKey();
    return {
      key,
      ms,
      node: (
        <Delayed ms={delayMs}>
          <SpriteStrip
            id={id}
            fps={fps}
            size={`calc(var(--u) * ${width})`}
            style={centered(width)}
            reducedMotion={false}
            onDone={() => remove(key)}
          />
        </Delayed>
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

  /** tech.clear_stock: small rising bubbles through the broth. */
  const bubbles = (): Item => {
    const key = nextKey();
    return {
      key,
      ms: 1800,
      node: (
        <>
          {CLARITY_BUBBLES.map(([dx, delay], index) => (
            <div
              key={index}
              className="cfx-part cfx-bubble"
              style={{
                ...centered(18),
                animationDelay: `${delay}ms`,
                "--cfx-dx": `calc(var(--u) * ${dx})`,
              } as CSSProperties}
            />
          ))}
        </>
      ),
    };
  };

  /** tech.salt_balance: fourteen white diamond crystals falling from above the bowl into it. */
  const salt = (): Item => {
    const key = nextKey();
    return {
      key,
      ms: 1100,
      node: (
        <>
          {SALT_PARTICLES.map(([x, y, delay], index) => (
            <div
              key={index}
              className="cfx-part cfx-salt"
              style={{
                ...centered(14),
                animationDelay: `${delay}ms`,
                "--cfx-x": `calc(var(--u) * ${x})`,
                "--cfx-y0": `calc(var(--u) * ${y})`,
              } as CSSProperties}
            />
          ))}
        </>
      ),
    };
  };

  /** step_changed "plating" (CFX015): dashed glowing ellipse over the placement area, pulses twice and fades. */
  const plating = (): Item => {
    const key = nextKey();
    return { key, ms: 2300, node: <div className="cfx-part cfx-plating-area" style={centeredBox(520, 330)} /> };
  };

  /** technique_applied: each technique gets its own look; roast keeps the spark/glow, unknown techniques use the generic glow. */
  const techniqueItems = (techniqueId: string): Array<Item | null> => {
    switch (techniqueId) {
      case "tech.clear_stock":
        return [sprite("FX002", 440, 12), layer("cfx-clarity-sweep", 640, 1100), bubbles()];
      case "tech.salt_balance":
        return [salt(), delayedSprite("FX004", 200, 16, 860, 1400)];
      case "tech.roast_onion":
      default:
        return [sparks(), layer("cfx-glow", 640, 1150)];
    }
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
        return techniqueItems(event.techniqueId);
      case "auto_arranged":
        return [layer("cfx-sweep", 640, 1250)];
      case "taste_confirmed":
        // The tasting scene opens at once and hides the kitchen stage, so a kitchen effect here would never be seen.
        // The tasting scene owns its own reveal/reaction (TastingPresentation).
        return [];
      case "recipe_saved":
        // CFX024: EFX024 (成功マル) stamp pops over the bowl with a ring shockwave, then a sparkle.
        return [
          image("EFX024", "cfx-stamp", 360, 1200),
          layer("cfx-shock-ring", 420, 900),
          delayedSprite("FX004", 320, 16, 520, 1200),
        ];
      case "step_changed":
        return event.step === "plating" ? [plating()] : [];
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
