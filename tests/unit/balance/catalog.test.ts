import { describe, expect, it } from "vitest";
import data from "../../../data/balance/catalog.json" with { type: "json" };
import { BalanceLoader, type BalanceCatalog } from "../../../src/systems/balance/catalog.js";
describe("BAL01 catalog", () => { it("loads the six draft ingredients and three techniques", () => { const c = new BalanceLoader(data as BalanceCatalog).loadValidated(); expect(Object.keys(c.ingredients)).toHaveLength(6); expect(Object.keys(c.techniques)).toHaveLength(3); expect(c.limits.toppingSlots).toBe(12); }); });
