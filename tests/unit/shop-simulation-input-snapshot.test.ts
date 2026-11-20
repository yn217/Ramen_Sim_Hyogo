import { expect, it } from "vitest";
import type { TasteScore } from "../../src/systems/cooking/domain.js";
import {
  DEFAULT_CUSTOMER_RULES,
  type CustomerArchetype,
  type MenuItem,
} from "../../src/systems/economy/customer-service.js";
import { ShopSimulation } from "../../src/systems/economy/shop-simulation.js";

const score: TasteScore = {
  total: 80,
  umami: 8,
  salt: 5,
  aroma: 5,
  texture: 6,
  diagnostics: [],
};

it("keeps validated menu lines stable when caller-owned menu data changes", () => {
  const menu: MenuItem[] = [{
    recipeId: "shoyu",
    price: 800,
    score,
    requirements: { noodle: 1, broth: 1 },
  }];
  const archetypes: CustomerArchetype[] = [{
    id: "local",
    nameKey: "customer.local",
    weights: { umami: 1 },
    priceSensitivity: 1,
    regionPreferences: [],
  }];
  const simulation = new ShopSimulation({
    menu,
    archetypes,
    ingredientUnitCosts: { noodle: 100, broth: 150 },
    customerRules: { ...DEFAULT_CUSTOMER_RULES, baseCustomers: 1 },
  });

  menu[0]!.price = 200;
  menu[0]!.requirements.noodle = 20;

  expect(simulation.menuLines()).toEqual([{
    recipeId: "shoyu",
    price: 800,
    cost: 250,
    margin: 550,
    belowCost: false,
  }]);
});
