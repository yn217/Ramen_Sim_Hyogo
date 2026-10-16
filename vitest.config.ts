import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const root = fileURLToPath(new URL(".", import.meta.url));

export default defineConfig({
  // Node tools (tools/*.mjs) import the compiled domain from dist/src. Under Vitest they resolve to the TypeScript sources instead,
  // so unit tests behave the same on a clean clone (dist/ is git-ignored) and never test a stale build.
  resolve: { alias: [{ find: /^(?:\.\.\/)+dist\/src\/(.+)\.js$/, replacement: `${root}src/$1.ts` }] },
  test: { globals: true },
});
