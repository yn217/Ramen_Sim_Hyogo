/**
 * Deterministic helpers for BALSIM01. No Math.random, Date, or host APIs.
 * The fingerprint is a non-cryptographic 64-bit-ish digest used only to
 * detect data changes between reports, not for security.
 */

/** FNV-1a 32-bit hash of a string. */
export function fnv1a(input: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

/** mulberry32 PRNG returning floats in [0, 1). */
export function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** JSON with recursively sorted object keys, so equal data always serializes identically. */
export function stableStringify(value: unknown): string {
  if (value === null || typeof value !== "object") return JSON.stringify(value) ?? "null";
  if (Array.isArray(value)) return `[${value.map((item) => stableStringify(item)).join(",")}]`;
  const entries = Object.keys(value as Record<string, unknown>)
    .sort()
    .map((key) => `${JSON.stringify(key)}:${stableStringify((value as Record<string, unknown>)[key])}`);
  return `{${entries.join(",")}}`;
}

/** 64-bit-ish non-cryptographic fingerprint (two FNV-1a passes) as 16 hex chars. */
export function fingerprint(value: unknown): string {
  const text = stableStringify(value);
  return fnv1a(text).toString(16).padStart(8, "0") + fnv1a(`${text}|salt`).toString(16).padStart(8, "0");
}
