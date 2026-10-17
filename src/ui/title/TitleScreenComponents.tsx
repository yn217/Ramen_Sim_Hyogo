import { useState, type ReactNode } from "react";
import { SpriteStrip } from "../fx/SpriteStrip.js";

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

export function TitleBackground({ children }: { children: ReactNode }) {
  const [reducedMotion] = useState(prefersReducedMotion);
  return <div className="title-background">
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
    <p className="title-logo-kicker">港町の屋台から、五国の旅へ</p>
    <h1><span>Ramen Sim</span><strong>Hyogo</strong></h1>
    <PaperLabel>{text("proto.play.subtitle")}</PaperLabel>
  </div>;
}

export function TitleHeroCharacter() {
  return <div className="title-hero-character" aria-label="小春">
    <div className="hero-glow" />
    <img src={koharuPortraitUrl} alt="" />
    <span className="hero-caption">小春といっしょに、いただきます！</span>
  </div>;
}

export function SaveProgressBadge({ label, detail }: { label: string; detail?: string }) {
  return <span className="save-progress-badge"><strong>{label}</strong>{detail && <small>{detail}</small>}</span>;
}

export function ModeCardButton({ action }: { action: TitleAction }) {
  return <button className={`mode-card-button ${action.tone ?? "secondary"}`} onClick={action.onClick} disabled={action.disabled}>{action.label}<span aria-hidden="true">›</span></button>;
}

export function StoryModeCard({ action, progress }: { action: TitleAction; progress: ReactNode }) {
  return <WoodSignPanel className="mode-card story-mode-card">
    <div className="mode-card-art story-art" aria-hidden="true">📖</div>
    <div className="mode-card-content"><p className="mode-card-eyebrow">物語をめぐる</p><h2>ストーリーモード</h2><p>小春と五国を巡り、食材や技法を集める</p>{progress}<ModeCardButton action={action} /></div>
  </WoodSignPanel>;
}

export function FreeCookingModeCard({ action }: { action: TitleAction }) {
  return <WoodSignPanel className="mode-card free-mode-card">
    <div className="mode-card-art free-art" aria-hidden="true">🍜</div>
    <div className="mode-card-content"><p className="mode-card-eyebrow">自由に腕をふるう</p><h2>ラーメン制作モード</h2><p>自由に食材を選んで、自分だけの一杯を作る</p><ModeCardButton action={action} /></div>
  </WoodSignPanel>;
}

export function ModeSelectionArea({ children }: { children: ReactNode }) { return <div className="mode-selection-area">{children}</div>; }

export function GameButton({ action }: { action: TitleAction }) { return <button className="title-footer-button" onClick={action.onClick} disabled={action.disabled}>{action.label}</button>; }

export function TitleFooterMenu({ children }: { children: ReactNode }) { return <footer className="title-footer-menu">{children}</footer>; }

export function TitleScreenLayout({ children }: { children: ReactNode }) { return <TitleBackground>{children}</TitleBackground>; }
