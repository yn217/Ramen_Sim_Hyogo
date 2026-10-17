import { useEffect, useRef, useState, type CSSProperties } from "react";
import { Application, Graphics } from "pixi.js";
import type { StoryAcquisitionSession } from "../../core/application/story-acquisition-session.js";
import { harvestPhaseAt, loadHarvestTimingConfig, type HarvestTimingState } from "../../systems/minigames/harvest-timing.js";
import rawConfig from "../../../data/minigames/harvest-timing.json" with { type: "json" };
import ja from "../../../locales/ja/harvest-minigame.json" with { type: "json" };
import en from "../../../locales/en/harvest-minigame.json" with { type: "json" };

export interface HarvestTimingSceneProps {
  acquisition: StoryAcquisitionSession<HarvestTimingState>;
  lang: "ja" | "en";
  backgroundSrc?: string;
  targetName: string;
  targetIngredientId: string;
  targetImage?: string;
  rewards: readonly { id: string; name: string; amount: number; image?: string }[];
  onCommitted: () => void;
  onCancel: () => void;
}

const config = loadHarvestTimingConfig(rawConfig);
const buttonStyle: CSSProperties = { padding: "12px 22px", font: "inherit", minHeight: 48, cursor: "pointer" };

export function HarvestTimingScene({ acquisition, lang, backgroundSrc, targetName, targetIngredientId, targetImage, rewards, onCommitted, onCancel }: HarvestTimingSceneProps) {
  const dictionary = lang === "ja" ? ja : en;
  const text = Object.fromEntries(Object.entries(dictionary)
    .filter(([key]) => key.startsWith("story."))
    .map(([key, value]) => [key.slice(6), value])) as {
      [K in keyof typeof ja as K extends `story.${infer Name}` ? Name : never]: string
    };
  const [snapshot, setSnapshot] = useState(() => acquisition.snapshot);
  const [error, setError] = useState<"saveError" | "error" | "renderError" | undefined>();
  const [initialized, setInitialized] = useState(false);
  const host = useRef<HTMLDivElement>(null);
  const dialog = useRef<HTMLElement>(null);
  const clock = useRef({ started: 0, elapsed: 0, running: false });
  const transactionId = useRef<string | undefined>(undefined);
  const busy = useRef(false);
  const leaving = useRef(false);
  const feedback = useRef<{ at: number; phase: number; success: boolean } | undefined>(undefined);
  const pointerHeld = useRef(false);
  const spaceHeld = useRef(false);
  const current = useRef(snapshot);

  function refresh() {
    current.current = acquisition.snapshot;
    setSnapshot(current.current);
  }

  useEffect(() => {
    clock.current = { started: 0, elapsed: 0, running: false };
    transactionId.current = undefined;
    leaving.current = false;
    current.current = acquisition.snapshot;
    setSnapshot(current.current);
    setError(undefined);
  }, [acquisition]);

  useEffect(() => { dialog.current?.focus(); }, [acquisition]);

  useEffect(() => {
    const element = host.current;
    if (!element) return;
    const app = new Application();
    let disposed = false;
    let ready = false;
    const draw = () => {
      const timing = clock.current;
      const elapsed = timing.running ? Math.max(0, performance.now() - timing.started) : timing.elapsed;
      const phase = harvestPhaseAt(Math.max(0, elapsed - (current.current.session?.state.roundStartedAtMs ?? 0)), config.roundTripMs);
      const left = 24;
      const span = Math.max(1, app.screen.width - 48);
      const y = app.screen.height / 2;
      const x = left + span * phase;
      graphics.clear()
        .roundRect(left, y - 18, span, 36, 8).fill(0x465663)
        .rect(left + span * config.successWindow.start, y - 18, span * (config.successWindow.end - config.successWindow.start), 36).fill(0x38b878)
        .poly([x - 11, y - 42, x + 11, y - 42, x, y - 23]).fill(0xffd66e)
        .moveTo(x, y - 18).lineTo(x, y + 18).stroke({ color: 0xffd66e, width: 3 });
      const lastFeedback = feedback.current;
      if (lastFeedback) {
        const age = performance.now() - lastFeedback.at;
        const duration = 420;
        if (age < duration) {
          const progress = Math.max(0, age / duration);
          graphics.circle(left + span * lastFeedback.phase, y, 13 + progress * 25)
            .stroke({ color: lastFeedback.success ? 0x9dffbf : 0xff8e79, width: 4 - progress * 2.5, alpha: 1 - progress });
        } else feedback.current = undefined;
      }
    };
    const graphics = new Graphics();
    setInitialized(false);
    void app.init({ resizeTo: element, backgroundAlpha: 0, antialias: true,
      resolution: Math.min(window.devicePixelRatio || 1, 2), autoDensity: true }).then(() => {
      ready = true;
      if (disposed) {
        graphics.destroy();
        app.destroy(true, { children: true });
        return;
      }
      app.canvas.style.width = "100%";
      app.canvas.style.display = "block";
      element.append(app.canvas);
      app.stage.addChild(graphics);
      app.ticker.add(draw);
      setInitialized(true);
    }).catch(() => {
      graphics.destroy();
      if (!disposed) setError("renderError");
    });
    return () => {
      disposed = true;
      if (ready) {
        app.ticker.remove(draw);
        app.destroy(true, { children: true });
      }
    };
  }, []);

  function begin() {
    if (busy.current || leaving.current || !initialized) return;
    busy.current = true;
    try {
      const phase = acquisition.snapshot.phase;
      const id = crypto.randomUUID();
      const result = phase === "idle" ? acquisition.start(id) : acquisition.retry(id);
      if (result.ok) {
        clock.current = { started: performance.now(), elapsed: 0, running: true };
        setError(undefined);
      } else setError("error");
      refresh();
    } finally { busy.current = false; }
  }

  function harvest(now: number) {
    if (busy.current || leaving.current || !clock.current.running) return;
    const before = acquisition.snapshot;
    if (before.phase !== "playing" || !before.session) return;
    busy.current = true;
    try {
      const elapsed = Math.max(0, now - clock.current.started);
      const phase = harvestPhaseAt(Math.max(0, elapsed - before.session.state.roundStartedAtMs), config.roundTripMs);
      clock.current.elapsed = elapsed;
      const result = acquisition.submit({ kind: "harvest", seq: before.session.inputs.length + 1, value: clock.current.elapsed });
      if (!result.ok) setError("error");
      else {
        feedback.current = { at: performance.now(), phase, success: !result.value.state.failed };
        if (result.value.state.failed || result.value.state.hits === config.requiredHits) {
          const finished = acquisition.finish();
          clock.current.running = false;
          if (!finished.ok && acquisition.snapshot.phase !== "failed") setError("error");
        }
      }
      refresh();
    } finally { busy.current = false; }
  }

  useEffect(() => {
    const down = (event: KeyboardEvent) => {
      if (event.code !== "Space" || !clock.current.running) return;
      const target = event.target as HTMLElement | null;
      if (target?.closest("button, input, select, textarea, [contenteditable=true]") && target?.dataset.harvest !== "true") return;
      const now = performance.now();
      event.preventDefault();
      if (event.repeat || spaceHeld.current || pointerHeld.current) return;
      spaceHeld.current = true;
      harvest(now);
    };
    const up = (event: KeyboardEvent) => {
      if (event.code === "Space" && spaceHeld.current) { event.preventDefault(); spaceHeld.current = false; }
    };
    const release = () => { pointerHeld.current = false; };
    const blur = () => { release(); spaceHeld.current = false; };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("pointerup", release);
    window.addEventListener("pointercancel", release);
    window.addEventListener("blur", blur);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("pointerup", release);
      window.removeEventListener("pointercancel", release);
      window.removeEventListener("blur", blur);
    };
  }, [acquisition]);

  function commit() {
    if (busy.current || leaving.current || acquisition.snapshot.phase !== "completed") return;
    busy.current = true;
    try {
      transactionId.current ??= crypto.randomUUID();
      const result = acquisition.commit(transactionId.current);
      refresh();
      if (result.ok) { leaving.current = true; onCommitted(); }
      else setError("saveError");
    } catch { setError("saveError"); }
    finally { busy.current = false; }
  }

  function cancel() {
    if (busy.current || leaving.current) return;
    const phase = acquisition.snapshot.phase;
    if (phase === "playing" || phase === "failed") {
      const result = acquisition.cancel();
      refresh();
      if (!result.ok) { setError("error"); return; }
    }
    clock.current.running = false;
    leaving.current = true;
    onCancel();
  }

  const phase = snapshot.phase;
  const status = phase === "idle" ? text.ready : phase === "playing"
    ? (snapshot.session?.state.hits ? text.hit : text.playing) : text[phase];
  return <section ref={dialog} role="dialog" aria-modal="true" lang={lang} aria-labelledby="story-harvest-title" tabIndex={-1}
    onKeyDown={(event) => {
      if (event.key === "Escape") { event.preventDefault(); return; }
      if (event.key !== "Tab") return;
      const controls = Array.from(dialog.current?.querySelectorAll<HTMLButtonElement>("button:not(:disabled)") ?? []);
      if (!controls.length) { event.preventDefault(); return; }
      const first = controls[0]!;
      const last = controls.at(-1)!;
      if (event.shiftKey && (document.activeElement === first || document.activeElement === dialog.current)) {
        event.preventDefault(); last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault(); first.focus();
      }
    }}
    style={{ position: "fixed", inset: 0, zIndex: 100,
    overflow: "auto", background: backgroundSrc
      ? `linear-gradient(rgba(21,38,51,.42), rgba(21,38,51,.62)), url("${backgroundSrc}") center / cover no-repeat`
      : "#152633", color: "#fff", padding: "clamp(12px, 2vh, 28px)", boxSizing: "border-box" }}>
    <div style={{ maxWidth: 900, margin: "auto", display: "grid", gap: "clamp(10px, 1.7vh, 20px)" }}>
      <h1 id="story-harvest-title" style={{ margin: 0 }}>{text.title}</h1>
      <p style={{ margin: 0, lineHeight: 1.7 }}>{text.instructions}</p>
      <section data-role="harvest.acquisition-summary" aria-label={text.rewardHeading} style={{ padding: "clamp(10px, 1.5vh, 16px) clamp(12px, 2vw, 20px)", border: "1px solid #c99b57", borderRadius: 12, background: "rgba(255,248,230,.1)" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 14, marginBottom: 10 }}>
          {targetImage ? <img data-role="harvest.target-image" src={targetImage} alt="" width={88} height={88} style={{ width: "clamp(56px, 10vh, 88px)", height: "clamp(56px, 10vh, 88px)", objectFit: "contain", flex: "none" }} /> : null}
          <p data-role="harvest.target" style={{ margin: 0, fontSize: "1.15em" }}><strong>{text.targetHeading}:</strong> {targetName}</p>
        </div>
        <strong>{text.rewardHeading}</strong>
        <ul style={{ margin: "8px 0 0", paddingInlineStart: 24, display: "flex", flexWrap: "wrap", gap: "4px 28px" }}>
          {rewards.map((reward) => <li key={reward.id} data-ingredient-id={reward.id} style={{ display: "flex", alignItems: "center", gap: 6 }}>
            {reward.image ? <img src={reward.image} alt="" width={32} height={32} style={{ width: 32, height: 32, objectFit: "contain" }} /> : null}
            {reward.name} × {reward.amount}
          </li>)}
        </ul>
      </section>
      <div ref={host} role="img" aria-label={text.meter} style={{ width: "100%", height: "clamp(120px, 21vh, 220px)", pointerEvents: "none" }} />
      <p data-role="harvest.progress" style={{ margin: 0 }}>{text.progress.replace("{hits}", String(snapshot.session?.state.hits ?? 0)).replace("{required}", String(config.requiredHits))}</p>
      <p role="status" aria-live="polite" style={{ margin: 0 }}>{status}</p>
      {phase === "failed" || phase === "completed" ? (
        <p data-role="harvest.koharu-reaction" role="note" style={{ margin: 0, padding: "12px 18px", border: "2px solid #d9b66f", borderRadius: 16, background: "rgba(255,248,230,.96)", color: "#452c1d", lineHeight: 1.6, boxShadow: "0 4px 14px rgba(0,0,0,.2)" }}>
          <strong>{text.koharu}</strong><br />{phase === "failed"
            ? (text as Record<string, string>)[`failedReaction.${targetIngredientId}`] ?? text.failedReaction
            : (text as Record<string, string>)[`completedReaction.${targetIngredientId}`] ?? text.completedReaction}
        </p>
      ) : null}
      {error && <p role="alert" style={{ margin: 0, color: "#ffd66e" }}>{text[error]}</p>}
      <div style={{ display: "flex", flexWrap: "wrap", gap: 16 }}>
        {phase === "idle" && <button style={buttonStyle} disabled={!initialized} onClick={begin}>{text.start}</button>}
        {phase === "playing" && <button style={buttonStyle} data-harvest="true" onKeyDown={(event) => {
          if (event.key === "Enter" && event.repeat) event.preventDefault();
        }} onPointerDown={(event) => {
          const now = performance.now();
          if (event.button !== 0 || !event.isPrimary || pointerHeld.current || spaceHeld.current) return;
          pointerHeld.current = true;
          harvest(now);
        }} onClick={(event) => { if (event.detail === 0 && !spaceHeld.current && !pointerHeld.current) harvest(performance.now()); }}>{text.harvest}</button>}
        {(phase === "failed" || phase === "cancelled") && <button style={buttonStyle} disabled={!initialized} onClick={begin}>{text.retry}</button>}
        {phase === "completed" && <button style={buttonStyle} onClick={commit}>{error === "saveError" ? text.retryCommit : text.commit}</button>}
        <button style={buttonStyle} onClick={cancel}>{phase === "completed" ? text.leave : text.cancel}</button>
      </div>
    </div>
  </section>;
}
