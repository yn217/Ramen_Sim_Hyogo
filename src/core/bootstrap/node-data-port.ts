/**
 * Node fs DataPort for tests and tools. Paths are repository-relative (e.g. "data/events/story-events.json")
 * and must resolve inside `root`. Not used by the browser build.
 */
import { readFile } from "node:fs/promises";
import path from "node:path";
import type { DataPort } from "../data/index.js";

export interface NodeDataPortOptions {
  /** Absolute repository root. */
  readonly root: string;
}

export function createNodeDataPort(options: NodeDataPortOptions): DataPort {
  const root = path.resolve(options.root);
  return {
    async readJson(relativePath: string): Promise<unknown> {
      const full = path.resolve(root, relativePath);
      if (full !== root && !full.startsWith(root + path.sep)) {
        throw new Error(`path escapes repository root: ${relativePath}`);
      }
      let text: string;
      try {
        text = await readFile(full, "utf8");
      } catch (cause) {
        throw new Error(`file not readable: ${relativePath} (${errorCode(cause)})`);
      }
      try {
        return JSON.parse(text) as unknown;
      } catch (cause) {
        throw new Error(`invalid JSON in ${relativePath}: ${describe(cause)}`);
      }
    },
  };
}

function errorCode(cause: unknown): string {
  return typeof cause === "object" && cause !== null && "code" in cause ? String((cause as { code: unknown }).code) : describe(cause);
}

function describe(cause: unknown): string {
  return cause instanceof Error ? cause.message : String(cause);
}
