import { readFileSync } from "node:fs";
import { createPrototypeCatalog, type PrototypeCatalogue } from "./index.js";

/** Node adapter for the browser-safe catalog constructor. */
export function loadPrototypeCatalog(ingredientsPath: string, techniquesPath: string): PrototypeCatalogue {
  const ingredients = JSON.parse(readFileSync(ingredientsPath, "utf8")) as unknown;
  const techniques = JSON.parse(readFileSync(techniquesPath, "utf8")) as unknown;
  return createPrototypeCatalog(ingredients, techniques);
}
