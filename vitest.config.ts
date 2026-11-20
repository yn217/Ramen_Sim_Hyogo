import { fileURLToPath } from "node:url";
import { configDefaults, defineConfig } from "vitest/config";

const root = fileURLToPath(new URL(".", import.meta.url));

export default defineConfig({
  // Node tools (tools/*.mjs) import the compiled domain from dist/src. Under Vitest they resolve to the TypeScript sources instead,
  // so unit tests behave the same on a clean clone (dist/ is git-ignored) and never test a stale build.
  resolve: { alias: [{ find: /^(?:\.\.\/)+dist\/src\/(.+)\.js$/, replacement: `${root}src/$1.ts` }] },
  // `npm run build:domain` also emits the compiled tests into dist/tests; they must never run (wrong relative paths, stale).
  test: { globals: true, exclude: [...configDefaults.exclude, "dist/**"] },
});
