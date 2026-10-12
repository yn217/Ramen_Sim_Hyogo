export const ASSET_STATUSES = ["planned", "draft", "review", "approved", "integrated"] as const;
export type AssetStatus = (typeof ASSET_STATUSES)[number];

/** Declared rights state. Only an explicit "approved" counts; anything else blocks release. */
export type RightsState = "approved" | "not_approved" | "undeclared";

export interface AssetMeta {
  readonly id: string;
  readonly group: string;
  readonly status: AssetStatus;
  /** Repository-relative path. A trailing "/" means a directory of frames or variants. */
  readonly deliverable: string;
  readonly deliverableKind: "file" | "directory";
  readonly priority: string | null;
  readonly dependsOn: readonly string[];
  /** Optional path to a derived alpha occupancy mask (produced by tools/assets). */
  readonly alphaMask: string | null;
  readonly rights: RightsState;
  readonly releaseAllowed: boolean | null;
  /**
   * Metadata-only gate: status approved/integrated, rights approved, releaseAllowed true.
   * Physical presence on disk is checked by tools/assets/audit-manifest.mjs, not here.
   */
  readonly releaseReady: boolean;
}

export interface AssetIssue {
  readonly code: string;
  readonly severity: "error" | "warning";
  readonly assetId: string | null;
  readonly index: number;
  readonly message: string;
}

export type AssetResolution =
  | { readonly ok: true; readonly asset: AssetMeta }
  | { readonly ok: false; readonly code: "missing_asset"; readonly id: string };

const ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;
const RELEASE_STATUSES: ReadonlySet<string> = new Set(["approved", "integrated"]);

/** Read-only lookup over validated asset metadata. */
export class AssetRegistry {
  private readonly byId: Map<string, AssetMeta>;

  constructor(assets: readonly AssetMeta[]) {
    this.byId = new Map(assets.map((asset) => [asset.id, asset]));
  }

  get size(): number {
    return this.byId.size;
  }

  has(id: string): boolean {
    return this.byId.has(id);
  }

  get(id: string): AssetMeta | undefined {
    return this.byId.get(id);
  }

  resolve(id: string): AssetResolution {
    const asset = this.byId.get(id);
    return asset ? { ok: true, asset } : { ok: false, code: "missing_asset", id };
  }

  ids(): string[] {
    return [...this.byId.keys()];
  }

  all(): AssetMeta[] {
    return [...this.byId.values()];
  }

  /** Codes explaining why an asset cannot be released. Empty when releaseReady is true. */
  releaseBlockers(id: string): string[] {
    const asset = this.byId.get(id);
    if (!asset) return ["missing_asset"];
    const blockers: string[] = [];
    if (!RELEASE_STATUSES.has(asset.status)) blockers.push("status_not_release_ready");
    if (asset.rights !== "approved") blockers.push("rights_not_approved");
    if (asset.releaseAllowed !== true) blockers.push("release_not_allowed");
    return blockers;
  }
}

/**
 * Builds a registry from parsed manifest JSON (expected shape: { schemaVersion, assets: [...] }).
 * Malformed or duplicate entries are reported and skipped; the rest still load.
 * Pure: does not read files.
 */
export function buildAssetRegistry(raw: unknown): { readonly registry: AssetRegistry; readonly issues: AssetIssue[] } {
  const issues: AssetIssue[] = [];
  const assets: AssetMeta[] = [];
  const seen = new Set<string>();
  const report = (code: string, severity: AssetIssue["severity"], index: number, assetId: string | null, message: string): void => {
    issues.push({ code, severity, assetId, index, message });
  };

  const list = isObject(raw) && Array.isArray(raw["assets"]) ? raw["assets"] : null;
  if (list === null) {
    report("invalid_manifest", "error", -1, null, "manifest must contain an assets array");
    return { registry: new AssetRegistry([]), issues };
  }

  list.forEach((item: unknown, index) => {
    if (!isObject(item)) {
      report("invalid_entry", "error", index, null, "asset entry must be an object");
      return;
    }
    const id = typeof item["id"] === "string" && ID_PATTERN.test(item["id"]) ? item["id"] : null;
    if (id === null) {
      report("invalid_id", "error", index, null, `invalid asset ID ${String(item["id"])}`);
      return;
    }
    if (seen.has(id)) {
      report("duplicate_id", "error", index, id, `duplicate asset ID ${id}`);
      return;
    }
    seen.add(id);

    const status = item["status"];
    if (!isAssetStatus(status)) {
      report("invalid_status", "error", index, id, `unknown status ${String(status)}`);
      return;
    }

    const deliverable = typeof item["deliverable"] === "string" ? item["deliverable"] : "";
    if (!isSafeRelativePath(deliverable)) {
      report("invalid_deliverable", "error", index, id, `deliverable must be a relative path inside the repository`);
      return;
    }

    const alphaRaw = item["alphaMask"];
    const alphaMask = typeof alphaRaw === "string" ? alphaRaw : null;
    if (alphaRaw !== undefined && alphaRaw !== null && (alphaMask === null || !isSafeRelativePath(alphaMask))) {
      report("invalid_alpha_mask", "error", index, id, "alphaMask must be a relative path inside the repository");
      return;
    }

    const rights: RightsState =
      item["licenseStatus"] === undefined || item["licenseStatus"] === null
        ? "undeclared"
        : item["licenseStatus"] === "approved"
          ? "approved"
          : "not_approved";
    const releaseAllowed = typeof item["releaseAllowed"] === "boolean" ? item["releaseAllowed"] : null;
    const dependsOn = Array.isArray(item["depends_on"]) ? item["depends_on"].filter((x): x is string => typeof x === "string") : [];
    const priority = typeof item["priority"] === "string" ? item["priority"] : null;
    const group = typeof item["group"] === "string" ? item["group"] : "";
    const releaseReady = RELEASE_STATUSES.has(status) && rights === "approved" && releaseAllowed === true;

    if (!RELEASE_STATUSES.has(status)) report("status_not_release_ready", "warning", index, id, `status ${status} is not release-ready`);
    if (rights !== "approved") report("rights_not_approved", "warning", index, id, `rights state is ${rights}`);
    if (releaseAllowed !== true) report("release_not_allowed", "warning", index, id, "releaseAllowed is not true");

    assets.push({
      id,
      group,
      status,
      deliverable,
      deliverableKind: deliverable.endsWith("/") ? "directory" : "file",
      priority,
      dependsOn,
      alphaMask,
      rights,
      releaseAllowed,
      releaseReady,
    });
  });

  const registry = new AssetRegistry(assets);
  for (const asset of assets) {
    for (const dependency of asset.dependsOn) {
      if (!registry.has(dependency)) {
        report("unknown_dependency", "warning", -1, asset.id, `depends on undefined asset ${dependency}`);
      }
    }
  }
  return { registry, issues };
}

/** Rejects absolute paths, drive letters, backslash escapes, and any ".." segment. */
export function isSafeRelativePath(path: string): boolean {
  if (path === "" || path.startsWith("/") || path.startsWith("\\") || /^[A-Za-z]:/.test(path) || path.includes("\\")) return false;
  return !path.split("/").some((segment) => segment === "..");
}

/**
 * Keyed cache for decoded asset handles. Concurrent acquires share one in-flight load;
 * a failed load is removed so the next acquire retries. Pure bookkeeping: the loader is injected.
 */
export class AssetCache<T> {
  private readonly entries = new Map<string, Promise<T>>();

  constructor(
    private readonly registry: AssetRegistry,
    private readonly loadAsset: (asset: AssetMeta) => Promise<T>,
  ) {}

  has(id: string): boolean {
    return this.entries.has(id);
  }

  acquire(id: string): Promise<T> {
    const existing = this.entries.get(id);
    if (existing) return existing;
    const resolution = this.registry.resolve(id);
    if (!resolution.ok) return Promise.reject(new Error(`missing_asset:${id}`));
    const pending = this.loadAsset(resolution.asset).catch((error: unknown) => {
      this.entries.delete(id);
      throw error;
    });
    this.entries.set(id, pending);
    return pending;
  }

  evict(id: string): boolean {
    return this.entries.delete(id);
  }

  clear(): void {
    this.entries.clear();
  }
}

function isAssetStatus(value: unknown): value is AssetStatus {
  return typeof value === "string" && (ASSET_STATUSES as readonly string[]).includes(value);
}

function isObject(value: unknown): value is Readonly<Record<string, unknown>> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
