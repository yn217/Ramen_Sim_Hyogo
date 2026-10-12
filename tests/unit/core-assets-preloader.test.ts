import { describe, expect, it } from "vitest";
import { AssetPreloader, buildAssetRegistry, type AssetLoadPort, type AssetMeta } from "../../src/core/assets/index.js";

const { registry } = buildAssetRegistry({
  assets: [
    { id: "EFX001", status: "planned", deliverable: "a/efx001/" },
    { id: "EFX002", status: "planned", deliverable: "a/efx002/" },
    { id: "EFX003", status: "planned", deliverable: "a/efx003/" },
    { id: "EFX001S", status: "planned", deliverable: "a/efx001s.png" },
    { id: "BAD", status: "planned", deliverable: "a/bad.png" },
  ],
});

type Deferred = { id: string; resolve: (value: string) => void; reject: (error: unknown) => void; signal: AbortSignal };

/** Loader whose promises are settled by the test, so ordering and cancellation are explicit. */
function manualLoader(): { port: AssetLoadPort<string>; pending: Deferred[]; started: string[] } {
  const pending: Deferred[] = [];
  const started: string[] = [];
  return {
    pending,
    started,
    port: {
      load(asset: AssetMeta, signal: AbortSignal) {
        started.push(asset.id);
        return new Promise<string>((resolve, reject) => {
          pending.push({ id: asset.id, resolve, reject, signal });
        });
      },
    },
  };
}

const flush = async (): Promise<void> => {
  for (let i = 0; i < 5; i += 1) await Promise.resolve();
};

describe("AssetPreloader", () => {
  it("loads higher priority first with concurrency 1 and reports a summary", async () => {
    const loader = manualLoader();
    const preloader = new AssetPreloader<string>({
      registry,
      loader: loader.port,
      placeholder: (id) => `placeholder:${id}`,
      concurrency: 1,
    });
    const session = preloader.startSession([
      { id: "EFX001", priority: 1 },
      { id: "EFX002", priority: 5 },
      { id: "EFX003", priority: 1 },
    ]);
    await flush();
    expect(loader.started).toEqual(["EFX002"]);
    loader.pending[0]?.resolve("h2");
    await flush();
    expect(loader.started).toEqual(["EFX002", "EFX001"]);
    loader.pending[1]?.resolve("h1");
    await flush();
    loader.pending[2]?.resolve("h3");
    await expect(session.done).resolves.toEqual({ ready: 3, fallback: 0, cancelled: 0 });
    expect(preloader.get("EFX002")).toEqual({ id: "EFX002", source: "primary", value: "h2", reason: null });
  });

  it("falls back to the static alternative, then to a placeholder, without throwing", async () => {
    const loader = manualLoader();
    const preloader = new AssetPreloader<string>({
      registry,
      loader: loader.port,
      placeholder: (id, reason) => `placeholder:${id}:${reason}`,
      staticAlternative: (asset) => (asset.id === "EFX001" ? "EFX001S" : asset.id === "EFX002" ? "BAD" : null),
      concurrency: 3,
    });
    const session = preloader.startSession([{ id: "EFX001" }, { id: "EFX002" }, { id: "EFX003" }, { id: "NOPE" }]);
    await flush();
    loader.pending.find((d) => d.id === "EFX001")?.reject(new Error("decode"));
    loader.pending.find((d) => d.id === "EFX002")?.reject(new Error("decode"));
    loader.pending.find((d) => d.id === "EFX003")?.reject(new Error("decode"));
    await flush();
    loader.pending.find((d) => d.id === "EFX001S")?.resolve("still");
    loader.pending.find((d) => d.id === "BAD")?.reject(new Error("decode"));
    await flush();
    const summary = await session.done;
    expect(summary).toEqual({ ready: 1, fallback: 3, cancelled: 0 });
    expect(preloader.get("EFX001")).toEqual({ id: "EFX001", source: "static", value: "still", reason: "load_failed" });
    expect(preloader.get("EFX002")).toEqual({ id: "EFX002", source: "placeholder", value: "placeholder:EFX002:load_failed", reason: "load_failed" });
    expect(preloader.get("NOPE")).toEqual({ id: "NOPE", source: "placeholder", value: "placeholder:NOPE:missing_asset", reason: "missing_asset" });
    expect(preloader.isReady("EFX002")).toBe(false);
    expect(preloader.isReady("EFX001")).toBe(true);
  });

  it("aborts in-flight loads and ignores their late results when a new session starts", async () => {
    const loader = manualLoader();
    const preloader = new AssetPreloader<string>({ registry, loader: loader.port, placeholder: () => "ph", concurrency: 2 });
    const first = preloader.startSession([{ id: "EFX001" }, { id: "EFX002" }]);
    await flush();
    const staleSignal = loader.pending[0]?.signal;
    const second = preloader.startSession([{ id: "EFX003" }]);
    expect(first.cancelled).toBe(true);
    expect(staleSignal?.aborted).toBe(true);
    // The loader ignores abort and resolves late; the stale result must not be stored.
    loader.pending[0]?.resolve("stale");
    loader.pending[1]?.resolve("stale2");
    await flush();
    expect(preloader.get("EFX001")).toBeUndefined();
    expect(preloader.get("EFX002")).toBeUndefined();
    await expect(first.done).resolves.toEqual({ ready: 0, fallback: 0, cancelled: 2 });
    loader.pending.find((d) => d.id === "EFX003")?.resolve("fresh");
    await expect(second.done).resolves.toEqual({ ready: 1, fallback: 0, cancelled: 0 });
    expect(preloader.get("EFX003")?.value).toBe("fresh");
  });

  it("cancel() drops queued requests and resolves done immediately", async () => {
    const loader = manualLoader();
    const preloader = new AssetPreloader<string>({ registry, loader: loader.port, placeholder: () => "ph", concurrency: 1 });
    const session = preloader.startSession([{ id: "EFX001" }, { id: "EFX002" }, { id: "EFX003" }]);
    await flush();
    session.cancel();
    await expect(session.done).resolves.toEqual({ ready: 0, fallback: 0, cancelled: 3 });
    expect(loader.started).toEqual(["EFX001"]);
    expect(session.cancelled).toBe(true);
  });

  it("does not reload assets that are already ready", async () => {
    const loader = manualLoader();
    const preloader = new AssetPreloader<string>({ registry, loader: loader.port, placeholder: () => "ph" });
    const first = preloader.startSession([{ id: "EFX001" }]);
    await flush();
    loader.pending[0]?.resolve("ready");
    await first.done;
    const second = preloader.startSession([{ id: "EFX001" }, { id: "EFX001", priority: 9 }]);
    await expect(second.done).resolves.toEqual({ ready: 1, fallback: 0, cancelled: 0 });
    expect(loader.started).toEqual(["EFX001"]);
  });

  it("retries placeholders in a later session", async () => {
    const loader = manualLoader();
    const preloader = new AssetPreloader<string>({ registry, loader: loader.port, placeholder: () => "ph" });
    const first = preloader.startSession([{ id: "EFX002" }]);
    await flush();
    loader.pending[0]?.reject(new Error("io"));
    await first.done;
    expect(preloader.isReady("EFX002")).toBe(false);
    const second = preloader.startSession([{ id: "EFX002" }]);
    await flush();
    loader.pending[1]?.resolve("ok");
    await expect(second.done).resolves.toEqual({ ready: 1, fallback: 0, cancelled: 0 });
    expect(preloader.isReady("EFX002")).toBe(true);
  });

  it("rejects an invalid concurrency setting", () => {
    expect(() => new AssetPreloader<string>({ registry, loader: manualLoader().port, placeholder: () => "ph", concurrency: 0 })).toThrow(RangeError);
  });
});
