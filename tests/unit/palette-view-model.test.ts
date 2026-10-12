import { describe, expect, it } from "vitest";
import { loadPrototypeCatalog } from "../../src/systems/cooking/prototype/node-loader.js";
import { PALETTE_CATEGORIES, PALETTE_PAGE_SIZE, paginate, paletteItems } from "../../src/ui/cooking/palette-view-model.js";

const catalogue = loadPrototypeCatalog("data/ingredients/catalog.prototype.json", "data/techniques/catalog.prototype.json");

describe("palette categories", () => {
  it("classify by the catalogue category attribute only", () => {
    const ids = (category: Parameters<typeof paletteItems>[1]) => paletteItems(catalogue, category).map((item) => item.id).sort();
    expect(ids("soup")).toEqual(catalogue.ingredients.filter((item) => item.category === "broth_source").map((item) => item.id).sort());
    expect(ids("noodle")).toEqual(catalogue.ingredients.filter((item) => item.category === "noodle").map((item) => item.id).sort());
    expect(ids("seasoning")).toEqual(catalogue.ingredients.filter((item) => item.category === "seasoning").map((item) => item.id).sort());
    expect(ids("topping")).toEqual(catalogue.ingredients.filter((item) => item.category === "topping").map((item) => item.id).sort());
    expect(ids("all")).toHaveLength(catalogue.ingredients.length);
  });
  it("aroma oil has no data yet: it is not ready and lists nothing", () => {
    expect(PALETTE_CATEGORIES.find((def) => def.id === "aroma")?.ready).toBe(false);
    expect(paletteItems(catalogue, "aroma")).toEqual([]);
  });
});

describe("palette paging (3x3)", () => {
  const items = Array.from({ length: 20 }, (_, index) => index);
  it("shows at most nine per page and the last page only what exists", () => {
    expect(PALETTE_PAGE_SIZE).toBe(9);
    expect(paginate(items, 1)).toMatchObject({ page: 1, pageCount: 3 });
    expect(paginate(items, 1).items).toHaveLength(9);
    expect(paginate(items, 3).items).toEqual([18, 19]);
  });
  it("clamps the page and never pads or hides an empty list", () => {
    expect(paginate(items, 9).page).toBe(3);
    expect(paginate(items, 0).page).toBe(1);
    expect(paginate([], 1)).toEqual({ items: [], page: 1, pageCount: 1 });
  });
});
