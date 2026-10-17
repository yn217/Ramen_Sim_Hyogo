import { useEffect, useRef, useState, type ReactNode } from "react";
import { SpriteStrip } from "../fx/SpriteStrip.js";
import { efxUrl } from "../fx/fx-assets.js";

// Bundled (hashed) URL: a raw absolute asset path only exists on the dev server and 404s in a production build.
const koharuPortraitUrl = new URL("../../../assets/characters/portraits/ch001/CH001_base_standing.png", import.meta.url).href;

type TitleAction = { label: string; onClick?: () => void; disabled?: boolean | undefined; tone?: "primary" | "secondary" | undefined };

/** Ambient petal drifts (FX007) in the upper scene; sizes/opacity vary per instance, drift timing lives in title-fx.css. */
const PETALS = [
  { cls: "fx-petal-a", left: "6%", top: "10%", size: 190, opacity: 0.5 },
  { cls: "fx-petal-b", left: "56%", top: "20%", size: 130, opacity: 0.45 },
  { cls: "fx-petal-c", left: "76%", top: "4%", size: 230, opacity: 0.4 },
] as const;

/** OS-level reduced motion, read once at mount; the petal strips then render nothing. */
const prefersReducedMotion = (): boolean =>
  typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Parallax and tap effects are off under OS reduced motion or the in-app setting (data-reduced-motion on the title <main>). Checked at event time. */
const titleMotionReduced = (scope: Element | null): boolean => {
  if (prefersReducedMotion()) return true;
  const screen = scope?.closest(".title-screen") ?? scope?.querySelector(".title-screen") ?? null;
  return screen?.getAttribute("data-reduced-motion") === "true";
};

const HEART_EFX_ID = "EFX010"; // ハート (data/assets/expression-effects-manifest.json); EFX009 is きらきら.
const clampUnit = (value: number): number => Math.max(-1, Math.min(1, value));

export function TitleBackground({ children }: { children: ReactNode }) {
  const [reducedMotion] = useState(prefersReducedMotion);
  const rootRef = useRef<HTMLDivElement>(null);

  // Pointer parallax: window-level pointermove, rAF-throttled, writes --px/--py (-1..1) on this element.
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    let frame: number | null = null;
    let nextX = 0;
    let nextY = 0;
    const apply = (x: number, y: number) => {
      root.style.setProperty("--px", x.toFixed(3));
      root.style.setProperty("--py", y.toFixed(3));
    };
    const reset = () => {
      if (frame !== null) cancelAnimationFrame(frame);
      frame = null;
      apply(0, 0);
    };
    const onPointerMove = (event: PointerEvent) => {
      if (titleMotionReduced(root)) {
        reset();
        return;
      }
      nextX = clampUnit((event.clientX / Math.max(1, window.innerWidth)) * 2 - 1);
      nextY = clampUnit((event.clientY / Math.max(1, window.innerHeight)) * 2 - 1);
      if (frame === null) {
        frame = requestAnimationFrame(() => {
          frame = null;
          apply(nextX, nextY);
        });
      }
    };
    // pointerout with no relatedTarget means the pointer left the window: ease back to centre.
    const onPointerOut = (event: PointerEvent) => {
      if (event.relatedTarget === null) reset();
    };
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("pointerout", onPointerOut);
    return () => {
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerout", onPointerOut);
      if (frame !== null) cancelAnimationFrame(frame);
      root.style.removeProperty("--px");
      root.style.removeProperty("--py");
    };
  }, []);

  return <div className="title-background" ref={rootRef}>
    <div className="title-fx-layer" aria-hidden="true">
      {Array.from({ length: 12 }, (_, index) => <span key={index} className="fx-mote" />)}
      {PETALS.map((petal) => (
        <SpriteStrip key={petal.cls} id="FX007" fps={10} loop size={`calc(var(--u) * ${petal.size})`} className={`fx-petal ${petal.cls}`}
          reducedMotion={reducedMotion} style={{ left: `${petal.left}`, top: `${petal.top}`, opacity: petal.opacity }} />
      ))}
    </div>
    {children}
  </div>;
}

export function DecorativeFrame({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`decorative-frame ${className}`}>{children}</div>;
}

export function PaperLabel({ children }: { children: ReactNode }) {
  return <span className="paper-label">{children}</span>;
}

export function WoodSignPanel({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <section className={`wood-sign-panel ${className}`}>{children}</section>;
}

export function TitleLogoBlock({ text }: { text: (key: string) => string }) {
  return <div className="title-logo-block">
    <p className="title-logo-kicker">{text("title.logo.kicker")}</p>
    <h1><span>Ramen Sim</span><strong>Hyogo</strong></h1>
    <PaperLabel>{text("proto.play.subtitle")}</PaperLabel>
  </div>;
}

export function TitleHeroCharacter({ text }: { text: (key: string) => string }) {
  const imgRef = useRef<HTMLImageElement>(null);
  // heartTick > 0 only after a tap, so the heart's entrance animation never plays on page load.
  const [heartTick, setHeartTick] = useState(0);
  const heartUrl = efxUrl(HEART_EFX_ID);

  const onKoharuTap = () => {
    if (titleMotionReduced(imgRef.current)) return;
    // Web Animations API: restarts cleanly on every tap and composes above the CSS idle bob while it runs.
    imgRef.current?.animate?.(
      [
        { transform: "translate3d(0, 0, 0) scale(1, 1)" },
        { transform: "translate3d(0, -24px, 0) scale(1.02, .98)", offset: 0.35 },
        { transform: "translate3d(0, 0, 0) scale(1.03, .97)", offset: 0.6 },
        { transform: "translate3d(0, 0, 0) scale(1, 1)" },
      ],
      { duration: 620, easing: "ease-out" },
    );
    setHeartTick((tick) => tick + 1);
  };

  return <div className="title-hero-character">
    <div className="hero-glow" />
    <img ref={imgRef} src={koharuPortraitUrl} alt={text("title.hero.name")} onClick={onKoharuTap} />
    {heartTick > 0 && <span key={heartTick} className="title-hero-heart" aria-hidden="true">
      {heartUrl ? <img src={heartUrl} alt="" /> : "♥"}
    </span>}
    <span className="hero-caption">{text("title.hero.caption")}</span>
  </div>;
}

export function SaveProgressBadge({ label, detail }: { label: string; detail?: string }) {
  return <span className="save-progress-badge"><strong>{label}</strong>{detail && <small>{detail}</small>}</span>;
}

export function ModeCardButton({ action }: { action: TitleAction }) {
  return <button className={`mode-card-button ${action.tone ?? "secondary"}`} onClick={action.onClick} disabled={action.disabled}>{action.label}<span aria-hidden="true">›</span></button>;
}

export function StoryModeCard({ action, progress, text }: { action: TitleAction; progress: ReactNode; text: (key: string) => string }) {
  return <WoodSignPanel className="mode-card story-mode-card">
    <div className="mode-card-art story-art" aria-hidden="true">📖</div>
    <div className="mode-card-content"><p className="mode-card-eyebrow">{text("title.mode.story.eyebrow")}</p><h2>{text("title.mode.story.name")}</h2><p>{text("title.mode.story.description")}</p>{progress}<ModeCardButton action={action} /></div>
  </WoodSignPanel>;
}

export function FreeCookingModeCard({ action, text }: { action: TitleAction; text: (key: string) => string }) {
  return <WoodSignPanel className="mode-card free-mode-card">
    <div className="mode-card-art free-art" aria-hidden="true">🍜</div>
    <div className="mode-card-content"><p className="mode-card-eyebrow">{text("title.mode.free.eyebrow")}</p><h2>{text("title.mode.free.name")}</h2><p>{text("title.mode.free.description")}</p><ModeCardButton action={action} /></div>
  </WoodSignPanel>;
}

export function ModeSelectionArea({ children }: { children: ReactNode }) { return <div className="mode-selection-area">{children}</div>; }

export function GameButton({ action }: { action: TitleAction }) { return <button className="title-footer-button" onClick={action.onClick} disabled={action.disabled}>{action.label}</button>; }

export function TitleFooterMenu({ children }: { children: ReactNode }) { return <footer className="title-footer-menu">{children}</footer>; }

export function TitleScreenLayout({ children }: { children: ReactNode }) { return <TitleBackground>{children}</TitleBackground>; }
