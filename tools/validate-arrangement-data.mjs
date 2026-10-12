import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { loadArrangementTemplateCatalog } from "../dist/src/systems/plating/auto/template-catalog.js";

const root = fileURLToPath(new URL("..", import.meta.url));
const read = (relativePath) => JSON.parse(readFileSync(`${root}/${relativePath}`, "utf8"));

export function validateArrangementData(data = {
  layouts: read("data/dishes/auto-layouts.prototype.json"),
  vessels: read("data/dishes/vessels.prototype.json"),
}) {
  const vesselMasks = Object.fromEntries((data.vessels?.vessels ?? []).map((vessel) => [vessel.id, vessel.placementMask]));
  const catalog = loadArrangementTemplateCatalog(data.layouts, vesselMasks);
  return {
    vessels: Object.keys(catalog.vessels).length,
    templates: Object.values(catalog.vessels).reduce((count, templates) => count + templates.length, 0),
  };
}
