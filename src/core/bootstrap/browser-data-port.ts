/**
 * Browser DataPort that reads repository-relative paths over HTTP with fetch.
 *
 * Failures are explicit: a network error, a non-2xx status (including the 200 HTML fallback of a
 * SPA server, which then fails as invalid JSON) and malformed JSON each throw an Error that names the URL.
 * `fetchImpl` is injectable so tests can simulate every failure mode.
 */
import type { DataPort } from "../data/index.js";

export interface BrowserDataPortOptions {
  /** URL prefix the repository paths are appended to, e.g. "/" or "/content/". Trailing slash optional. */
  readonly baseUrl?: string;
  readonly fetchImpl?: (input: string) => Promise<Pick<Response, "ok" | "status" | "statusText" | "text">>;
}

export function createBrowserDataPort(options: BrowserDataPortOptions = {}): DataPort {
  const base = options.baseUrl ?? "/";
  const prefix = base.endsWith("/") ? base : `${base}/`;
  const fetchImpl = options.fetchImpl ?? ((input: string) => globalThis.fetch(input));

  return {
    async readJson(relativePath: string): Promise<unknown> {
      const url = `${prefix}${relativePath.replace(/^\/+/, "")}`;
      let response: Awaited<ReturnType<NonNullable<BrowserDataPortOptions["fetchImpl"]>>>;
      try {
        response = await fetchImpl(url);
      } catch (cause) {
        throw new Error(`network error fetching ${url}: ${describe(cause)}`);
      }
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}${response.statusText ? ` ${response.statusText}` : ""} for ${url}`);
      }
      let text: string;
      try {
        text = await response.text();
      } catch (cause) {
        throw new Error(`could not read body of ${url}: ${describe(cause)}`);
      }
      try {
        return JSON.parse(text) as unknown;
      } catch (cause) {
        throw new Error(`invalid JSON at ${url}: ${describe(cause)}`);
      }
    },
  };
}

function describe(cause: unknown): string {
  return cause instanceof Error ? cause.message : String(cause);
}
