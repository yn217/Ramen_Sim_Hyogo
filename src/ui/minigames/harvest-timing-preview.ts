import { Application, Graphics } from "pixi.js";
import rawConfig from "../../../data/minigames/harvest-timing.json" with { type: "json" };
import ja from "../../../locales/ja/harvest-minigame.json" with { type: "json" };
import en from "../../../locales/en/harvest-minigame.json" with { type: "json" };
import { applyInput, cancelSession, completeSession, createSession, startSession, type MiniGameSession, type Outcome } from "../../systems/minigames/domain.js";
import { createHarvestTimingDefinition, harvestPhaseAt, loadHarvestTimingConfig, type HarvestTimingState } from "../../systems/minigames/harvest-timing.js";

function element<T extends HTMLElement>(id: string): T {
  const value = document.getElementById(id);
  if (!value) throw new Error(`missing_element:${id}`);
  return value as T;
}
function unwrap<T>(result: Outcome<T>): T {
  if (!result.ok) throw new Error(result.code);
  return result.value;
}

const language = element<HTMLSelectElement>("language");
language.value = new URLSearchParams(location.search).get("lang") === "en" ? "en" : "ja";
const start = element<HTMLButtonElement>("start");
const harvest = element<HTMLButtonElement>("harvest");
const retry = element<HTMLButtonElement>("retry");
const cancel = element<HTMLButtonElement>("cancel");
const status = element("status");
const host = element("meter");
let message: "ready" | "playing" | "hit" | "failed" | "completed" | "cancelled" | "error" = "ready";
let session: MiniGameSession<HarvestTimingState> | undefined;
let attemptStartedAt = 0;
let frozenElapsed = 0;
let generation = 0;
let initialized = false;
const config = loadHarvestTimingConfig(rawConfig);
const definition = createHarvestTimingDefinition(config);
const app = new Application();
const graphics = new Graphics();

function playing(): boolean {
  return session?.status === "playing" && !session.state.failed;
}
function refresh(): void {
  const text = language.value === "en" ? en : ja;
  document.documentElement.lang = language.value;
  document.title = text.title;
  for (const key of ["title", "notice", "instructions", "start", "harvest", "retry", "cancel"] as const) element(key).textContent = text[key];
  element("language-label").textContent = text.language;
  host.setAttribute("aria-label", text.meter);
  element("progress").textContent = text.progress.replace("{hits}", String(session?.state.hits ?? 0)).replace("{required}", String(config.requiredHits));
  status.textContent = text[message];
  status.dataset.state = session?.state.failed ? "failed" : session?.status ?? "ready";
  start.disabled = !initialized || session !== undefined;
  harvest.disabled = !playing();
  retry.disabled = !initialized || session === undefined || playing();
  cancel.disabled = !playing();
}
function begin(): void {
  session = unwrap(startSession(unwrap(createSession(definition, `dev-harvest-${++generation}`))));
  attemptStartedAt = performance.now();
  frozenElapsed = 0;
  message = "playing";
  refresh();
}
function collect(now: number): void {
  if (!session || !playing()) return;
  frozenElapsed = Math.max(0, now - attemptStartedAt);
  session = unwrap(applyInput(definition, session, { seq: session.inputs.length + 1, kind: "harvest", value: frozenElapsed }));
  message = session.state.failed ? "failed" : "hit";
  if (definition.isComplete(session.state)) {
    session = unwrap(completeSession(definition, session)).session;
    message = "completed";
  }
  refresh();
}
function draw(): void {
  const elapsed = playing() ? Math.max(0, performance.now() - attemptStartedAt) : frozenElapsed;
  const phase = harvestPhaseAt(Math.max(0, elapsed - (session?.state.roundStartedAtMs ?? 0)), config.roundTripMs);
  const width = app.screen.width;
  const height = app.screen.height;
  const left = 24;
  const span = Math.max(1, width - left * 2);
  const y = height / 2;
  const x = left + span * phase;
  graphics.clear()
    .roundRect(left, y - 18, span, 36, 8).fill(0x465663)
    .rect(left + span * config.successWindow.start, y - 18, span * (config.successWindow.end - config.successWindow.start), 36).fill(0x38b878)
    .poly([x - 11, y - 42, x + 11, y - 42, x, y - 23]).fill(0xffd66e)
    .moveTo(x, y - 18).lineTo(x, y + 18).stroke({ color: 0xffd66e, width: 3 });
}

start.addEventListener("click", begin);
retry.addEventListener("click", begin);
// Pointer timing is sampled on press, never on the later click or a ticker callback.
harvest.addEventListener("pointerdown", (event) => {
  const now = performance.now();
  if (event.button === 0 && event.isPrimary) collect(now);
});
// Assistive activation / Enter generates a click with detail zero; pointer clicks are already handled.
harvest.addEventListener("click", (event) => { if (event.detail === 0) collect(performance.now()); });
let suppressSpaceRelease = false;
document.addEventListener("keydown", (event) => {
  if (event.code !== "Space" || event.target === language) return;
  if (!playing() && event.target !== harvest) return;
  const now = performance.now();
  suppressSpaceRelease = true;
  event.preventDefault();
  if (!event.repeat && playing()) collect(now);
});
document.addEventListener("keyup", (event) => {
  if (event.code === "Space" && suppressSpaceRelease) {
    event.preventDefault();
    suppressSpaceRelease = false;
  }
});
cancel.addEventListener("click", () => {
  if (!session || !playing()) return;
  frozenElapsed = performance.now() - attemptStartedAt;
  session = unwrap(cancelSession(session)).session;
  message = "cancelled";
  refresh();
});
language.addEventListener("change", refresh);
refresh();
async function initialize(): Promise<void> {
  await app.init({ resizeTo: host, backgroundAlpha: 0, antialias: true, resolution: Math.min(devicePixelRatio, 2), autoDensity: true });
  host.append(app.canvas);
  app.stage.addChild(graphics);
  app.ticker.add(draw);
  initialized = true;
  refresh();
}
void initialize().catch(() => { message = "error"; refresh(); });
window.addEventListener("pagehide", () => app.destroy(true, { children: true }), { once: true });
