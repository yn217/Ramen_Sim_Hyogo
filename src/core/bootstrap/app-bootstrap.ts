/**
 * BOOT01 AppBootstrap.
 *
 * Engine-neutral startup sequence. Every external effect (settings storage, data fetch,
 * asset decoding, save storage) enters through an injected port, so this module never touches
 * localStorage, fetch or a renderer directly.
 *
 * Phases run in order: settings -> data -> assets -> session -> saves -> scene.
 *
 * - Fatal content problems return a `data_error` result with a safe scene instead of throwing.
 * - Corrupt saves are reported per slot; they never block starting a new game.
 * - Runs are generation-tagged. A run that was cancelled or superseded by restart() never emits
 *   progress, never stores state, and its late completion is ignored.
 * - start() is idempotent: while a run is in flight it returns the same promise, and after a run
 *   completes it returns the same result. restart() is the only way to run again.
 * - Asset release is never inferred here: distribution lists only assets whose metadata has no
 *   release blockers (rights must be declared approved).
 */
import { DataLoader, type DataIssue, type DataLoadSpec, type DataPort, type GameDataBundle } from "../data/index.js";
import {
  AssetPreloader,
  buildAssetRegistry,
  type AssetLoadPort,
  type AssetRegistry,
  type PlaceholderReason,
  type PreloadRequest,
  type PreloadSession,
  type PreloadSummary,
} from "../assets/index.js";
import { DEFAULT_SETTINGS, SettingsService, type LocaleId, type SettingsPort, type UserSettings } from "../../systems/shell/settings-service.js";
import { TitleMenuService, type TitleSlotStatus } from "../../systems/shell/title-menu-service.js";
import type { SavePort } from "../../systems/save/save.js";
import { GameSessionFactory, type GameSessionFactoryOptions } from "../application/game-session-factory.js";
import { GameFlowRouter } from "../application/game-flow-router.js";
import { SceneRouter } from "../navigation/scene-router.js";
import type { GameState } from "../state/types.js";

export const BOOT_PHASES = ["settings", "data", "assets", "session", "saves", "scene"] as const;
export type BootPhase = (typeof BOOT_PHASES)[number];

export interface BootProgressEvent {
  readonly bootId: number;
  readonly phase: BootPhase;
  readonly status: "started" | "completed" | "failed";
}

export interface BootWarning {
  readonly phase: BootPhase;
  readonly code: string;
  readonly message: string;
}

export interface BootPorts<TAsset> {
  readonly settings: SettingsPort;
  readonly data: DataPort;
  readonly dataSpec: DataLoadSpec;
  /** Builds the runtime catalog from validated content. A throw is treated as a content error. */
  readonly createCatalog: (bundle: GameDataBundle) => GameState["catalog"];
  readonly saves: SavePort;
  readonly assetLoader: AssetLoadPort<TAsset>;
  readonly assetPlaceholder: (id: string, reason: PlaceholderReason) => TAsset;
  /** Optional assets to warm up before the title is shown. Empty by default. */
  readonly initialPreload?: readonly PreloadRequest[];
  readonly sessionOptions?: Omit<GameSessionFactoryOptions, "savePort">;
}

export interface AppBootstrapOptions<TAsset> {
  readonly ports: BootPorts<TAsset>;
  readonly onProgress?: (event: BootProgressEvent) => void;
}

export interface AssetDistribution {
  /** Assets with no release blockers (status approved/integrated, rights approved, releaseAllowed true). */
  readonly releaseReady: readonly string[];
  /** Everything else, including undeclared rights. Never treated as distributable. */
  readonly blocked: readonly { readonly id: string; readonly blockers: readonly string[] }[];
}

export interface BootReady<TAsset> {
  readonly status: "ready";
  readonly bootId: number;
  readonly locale: LocaleId;
  readonly settings: UserSettings;
  readonly scene: "title";
  readonly bundle: GameDataBundle;
  readonly router: SceneRouter;
  readonly flow: GameFlowRouter;
  /** Creates GameSessions on demand; the title scene does not start one eagerly. */
  readonly titleMenu: TitleMenuService;
  readonly saves: readonly TitleSlotStatus[];
  readonly assets: {
    readonly registry: AssetRegistry;
    readonly preloader: AssetPreloader<TAsset>;
    readonly preload: PreloadSummary | null;
    readonly distribution: AssetDistribution;
  };
  readonly warnings: readonly BootWarning[];
}

export interface BootDataError {
  readonly status: "data_error";
  readonly bootId: number;
  readonly locale: LocaleId;
  /** Safe state: no session and no title. The UI shows the data error screen. */
  readonly scene: "data_error";
  readonly issues: readonly DataIssue[];
  readonly warnings: readonly BootWarning[];
}

export interface BootFatal {
  readonly status: "fatal";
  readonly bootId: number;
  readonly phase: BootPhase;
  readonly code: string;
  readonly warnings: readonly BootWarning[];
}

export interface BootCancelled {
  readonly status: "cancelled";
  readonly bootId: number;
}

export type BootResult<TAsset> = BootReady<TAsset> | BootDataError | BootFatal | BootCancelled;

interface InFlight<TAsset> {
  readonly bootId: number;
  readonly promise: Promise<BootResult<TAsset>>;
  readonly settle: (result: BootResult<TAsset>) => void;
}

class RecordingDataPort implements DataPort {
  private readonly raw = new Map<string, unknown>();

  constructor(private readonly inner: DataPort) {}

  async readJson(path: string): Promise<unknown> {
    const value = await this.inner.readJson(path);
    this.raw.set(path, value);
    return value;
  }

  /** Raw JSON already read during this run, so the asset manifest is not fetched twice. */
  recorded(path: string): unknown {
    return this.raw.get(path);
  }
}

export class AppBootstrap<TAsset = unknown> {
  private generation = 0;
  private inFlight: InFlight<TAsset> | undefined;
  private completed: BootResult<TAsset> | undefined;
  private activePreload: PreloadSession | undefined;

  constructor(private readonly options: AppBootstrapOptions<TAsset>) {}

  /** Result of the last finished run, if any. */
  get result(): BootResult<TAsset> | undefined {
    return this.completed;
  }

  /** Starts a run. Idempotent: returns the in-flight or completed run instead of starting another. */
  start(): Promise<BootResult<TAsset>> {
    if (this.inFlight) return this.inFlight.promise;
    if (this.completed) return Promise.resolve(this.completed);
    this.generation += 1;
    return this.launch();
  }

  /** Abandons the in-flight run, if any. Its late completions are ignored. */
  cancel(): void {
    this.invalidateInFlight();
  }

  /** Cancels any run, discards the completed result, and starts a fresh run with a new boot id. */
  restart(): Promise<BootResult<TAsset>> {
    if (!this.invalidateInFlight()) this.generation += 1;
    this.completed = undefined;
    return this.launch();
  }

  /** Returns true when an in-flight run was invalidated; the generation is bumped exactly once for it. */
  private invalidateInFlight(): boolean {
    const run = this.inFlight;
    if (!run) return false;
    this.generation += 1;
    this.inFlight = undefined;
    this.activePreload?.cancel();
    this.activePreload = undefined;
    run.settle({ status: "cancelled", bootId: run.bootId });
    return true;
  }

  /** Requires the generation to have been advanced for this run already. */
  private launch(): Promise<BootResult<TAsset>> {
    const bootId = this.generation;
    let settle!: (result: BootResult<TAsset>) => void;
    const promise = new Promise<BootResult<TAsset>>((resolve) => {
      settle = resolve;
    });
    const run: InFlight<TAsset> = { bootId, promise, settle };
    this.inFlight = run;
    this.completed = undefined;

    void this.execute(bootId).then((result) => {
      if (this.inFlight !== run) return; // cancelled or superseded: its result is stale
      this.inFlight = undefined;
      this.activePreload = undefined;
      this.completed = result;
      run.settle(result);
    });
    return promise;
  }

  private isCurrent(bootId: number): boolean {
    return bootId === this.generation;
  }

  private emit(bootId: number, phase: BootPhase, status: BootProgressEvent["status"]): void {
    if (!this.isCurrent(bootId)) return;
    try {
      this.options.onProgress?.({ bootId, phase, status });
    } catch {
      // A faulty progress listener must not stop startup.
    }
  }

  private async execute(bootId: number): Promise<BootResult<TAsset>> {
    const ports = this.options.ports;
    const warnings: BootWarning[] = [];
    const cancelled: BootCancelled = { status: "cancelled", bootId };
    let phase: BootPhase = "settings";
    let locale: LocaleId = DEFAULT_SETTINGS.locale;

    try {
      // 1. Settings: invalid stored settings fall back to defaults and never block startup.
      this.emit(bootId, "settings", "started");
      const stored = new SettingsService(ports.settings).load();
      let settings: UserSettings;
      if (stored.ok) {
        settings = stored.settings;
      } else {
        settings = structuredClone(DEFAULT_SETTINGS);
        warnings.push({ phase, code: stored.code, message: "stored settings ignored; defaults applied" });
      }
      locale = settings.locale;
      this.emit(bootId, "settings", "completed");

      // 2. Data: fatal content problems stop here with a safe state.
      phase = "data";
      this.emit(bootId, phase, "started");
      const recording = new RecordingDataPort(ports.data);
      const loaded = await new DataLoader(recording).load(ports.dataSpec);
      if (!this.isCurrent(bootId)) return cancelled;
      if (!loaded.ok) {
        this.emit(bootId, phase, "failed");
        return { status: "data_error", bootId, locale, scene: "data_error", issues: loaded.issues, warnings };
      }
      let catalog: GameState["catalog"];
      try {
        catalog = ports.createCatalog(loaded.bundle);
      } catch (cause) {
        this.emit(bootId, phase, "failed");
        const issue: DataIssue = { code: "catalog_build_failed", severity: "error", path: "catalog", message: describe(cause) };
        return { status: "data_error", bootId, locale, scene: "data_error", issues: [issue], warnings };
      }
      for (const issue of loaded.warnings) {
        if (issue.severity === "warning") warnings.push({ phase, code: issue.code, message: issue.message });
      }
      this.emit(bootId, phase, "completed");

      // 3. Assets: registry from the manifest already read; preload failures fall back silently.
      phase = "assets";
      this.emit(bootId, phase, "started");
      const built = buildAssetRegistry(recording.recorded(ports.dataSpec.files.assetManifest));
      for (const issue of built.issues) {
        warnings.push({ phase, code: issue.code, message: issue.assetId ? `${issue.assetId}: ${issue.message}` : issue.message });
      }
      const preloader = new AssetPreloader<TAsset>({
        registry: built.registry,
        loader: ports.assetLoader,
        placeholder: ports.assetPlaceholder,
      });
      const session = preloader.startSession(ports.initialPreload ?? []);
      this.activePreload = session;
      let preload: PreloadSummary | null = null;
      try {
        preload = await session.done;
      } catch (cause) {
        warnings.push({ phase, code: "preload_failed", message: describe(cause) });
      }
      if (!this.isCurrent(bootId)) return cancelled;
      this.activePreload = undefined;
      const distribution = buildDistribution(built.registry);
      this.emit(bootId, phase, "completed");

      // 4. Session composition: GameSessionFactory and TitleMenuService. No GameSession is created yet.
      phase = "session";
      this.emit(bootId, phase, "started");
      const sessions = new GameSessionFactory({ ...ports.sessionOptions, savePort: ports.saves });
      const titleMenu = new TitleMenuService(ports.saves, sessions, catalog);
      this.emit(bootId, phase, "completed");

      // 5. Saves: detection only. Corrupt slots are reported, not fatal.
      phase = "saves";
      this.emit(bootId, phase, "started");
      const saves = await titleMenu.listSlots();
      if (!this.isCurrent(bootId)) return cancelled;
      for (const slot of saves) {
        if (!slot.valid) {
          warnings.push({ phase, code: slot.reason ?? "save_invalid", message: slot.slotId ? `slot ${slot.slotId} cannot be loaded` : "save slots unavailable" });
        }
      }
      this.emit(bootId, phase, "completed");

      // 6. Scene: always the title. Both routers start there.
      phase = "scene";
      this.emit(bootId, phase, "started");
      const router = new SceneRouter({ initial: "title" });
      const flow = new GameFlowRouter();
      this.emit(bootId, phase, "completed");

      return {
        status: "ready",
        bootId,
        locale,
        settings,
        scene: "title",
        bundle: loaded.bundle,
        router,
        flow,
        titleMenu,
        saves,
        assets: { registry: built.registry, preloader, preload, distribution },
        warnings,
      };
    } catch (cause) {
      if (!this.isCurrent(bootId)) return cancelled;
      this.emit(bootId, phase, "failed");
      warnings.push({ phase, code: "bootstrap_exception", message: describe(cause) });
      return { status: "fatal", bootId, phase, code: "bootstrap_exception", warnings };
    }
  }
}

function buildDistribution(registry: AssetRegistry): AssetDistribution {
  const releaseReady: string[] = [];
  const blocked: { id: string; blockers: string[] }[] = [];
  for (const id of registry.ids()) {
    const blockers = registry.releaseBlockers(id);
    if (blockers.length === 0) releaseReady.push(id);
    else blocked.push({ id, blockers });
  }
  return { releaseReady, blocked };
}

function describe(cause: unknown): string {
  return cause instanceof Error ? cause.message : String(cause);
}
