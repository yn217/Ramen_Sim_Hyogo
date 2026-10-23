/**
 * ECO01 ShopSimulation (pure domain).
 *
 * Responsibilities:
 * - Validate menu prices (integer minor currency units, bounded by PricingRules).
 * - Compute cost of goods (COGS) and profit for a committed service day from
 *   the ingredient consumption reported by CUSTOMER01.
 * - Delegate the actual sale/stock/fame/reputation update to the existing
 *   CustomerService.commitDay (CUSTOMER01 is reused unchanged).
 *
 * Interpretation notes (minimal, per spec ambiguity):
 * - Prices and costs are non-negative safe integers. Price below unit cost is
 *   allowed (reported as a warning via `belowCost`, not rejected).
 * - Cost is not paid at sale time; ingredients are paid for at purchase
 *   (TRADE01). COGS is reporting-only and does not change money.
 * - Every ingredient referenced by a menu requirement must have a unit cost,
 *   checked once at construction (data error detected early).
 * - Stock/money never go negative: commitDay clamps stock and only adds
 *   revenue; this module additionally validates the input ShopState and
 *   rejects results whose money would exceed Number.MAX_SAFE_INTEGER.
 * - Commit is atomic: the input state is never mutated; on any throw the
 *   caller keeps its previous state.
 */
import {
  CustomerService,
  type CustomerArchetype,
  type CustomerRules,
  type MenuItem,
  type ServiceContext,
  type ServiceDayPlan,
  type ServiceDayResult,
  type ShopState,
} from "./customer-service.js";

export interface PricingRules {
  version: string;
  /** Inclusive upper bound for any menu price (minor units). */
  maxPrice: number;
}

export const DEFAULT_PRICING_RULES: PricingRules = {
  version: "pricing-rules-v1",
  maxPrice: 10_000,
};

export interface DailySalesRecord {
  transactionId: string;
  gameDay: number;
  revenue: number;
  costOfGoods: number;
  profit: number;
  servedCount: number;
  unservedCount: number;
  /** Net stock change per ingredient for the day (<= 0). */
  stockDelta: Record<string, number>;
  fameDelta: number;
  reputationDelta: number;
  feedback: ServiceDayResult["feedback"];
}

export interface SalesCommitOutcome {
  state: ShopState;
  record: DailySalesRecord;
  /** "already_applied" means the state was returned unchanged. */
  code: "applied" | "already_applied";
}

const isSafeNonNegativeInt = (value: number): boolean => Number.isSafeInteger(value) && value >= 0;

export function validatePrice(price: number, pricing: PricingRules = DEFAULT_PRICING_RULES): void {
  if (!isSafeNonNegativeInt(price)) throw new Error("invalid_price");
  if (price > pricing.maxPrice) throw new Error("price_above_maximum");
}

/** Returns a new menu with one item re-priced. The input menu is not mutated. */
export function setMenuPrice(
  menu: readonly MenuItem[],
  recipeId: string,
  price: number,
  pricing: PricingRules = DEFAULT_PRICING_RULES,
): MenuItem[] {
  validatePrice(price, pricing);
  if (!menu.some((item) => item.recipeId === recipeId)) throw new Error("unknown_menu_recipe");
  return menu.map((item) => (item.recipeId === recipeId ? { ...item, price } : { ...item }));
}

/** Unit cost of one served dish (sum of requirement amounts times unit cost). */
export function dishCost(item: MenuItem, unitCosts: Readonly<Record<string, number>>): number {
  let total = 0;
  for (const [ingredientId, amount] of Object.entries(item.requirements)) {
    total += amount * (unitCosts[ingredientId] ?? 0);
  }
  return total;
}

export interface ShopSimulationConfig {
  menu: readonly MenuItem[];
  archetypes: readonly CustomerArchetype[];
  /** ingredientId -> cost per unit (minor units). Must cover all menu requirements. */
  ingredientUnitCosts: Readonly<Record<string, number>>;
  customerRules?: CustomerRules;
  pricing?: PricingRules;
}

export interface MenuLine {
  recipeId: string;
  price: number;
  cost: number;
  margin: number;
  belowCost: boolean;
}

export class ShopSimulation {
  private readonly customers: CustomerService;
  private readonly unitCosts: Readonly<Record<string, number>>;
  private readonly pricing: PricingRules;
  private readonly menuById: Map<string, MenuItem>;

  constructor(config: ShopSimulationConfig) {
    this.pricing = config.pricing ?? DEFAULT_PRICING_RULES;
    this.unitCosts = { ...config.ingredientUnitCosts };
    const menu = structuredClone(config.menu);
    for (const [ingredientId, cost] of Object.entries(this.unitCosts)) {
      if (!isSafeNonNegativeInt(cost)) throw new Error(`invalid_unit_cost:${ingredientId}`);
    }
    this.menuById = new Map(menu.map((item) => [item.recipeId, item]));
    for (const item of menu) {
      validatePrice(item.price, this.pricing);
      for (const ingredientId of Object.keys(item.requirements)) {
        if (!(ingredientId in this.unitCosts)) throw new Error(`missing_unit_cost:${ingredientId}`);
      }
    }
    this.customers = new CustomerService(config.archetypes, menu, config.customerRules);
  }

  /** Cost of ingredients consumed on a day (minor units). Pure; used when closing a day. */
  costOfIngredients(consumed: Readonly<Record<string, number>>): number {
    let total = 0;
    for (const [ingredientId, used] of Object.entries(consumed)) total += used * (this.unitCosts[ingredientId] ?? 0);
    return total;
  }

  /** Menu lines with cost/margin, for the pre-service screen. Pure. */
  menuLines(): MenuLine[] {
    return [...this.menuById.values()].map((item) => {
      const cost = dishCost(item, this.unitCosts);
      return { recipeId: item.recipeId, price: item.price, cost, margin: item.price - cost, belowCost: item.price < cost };
    });
  }

  /** Customer forecast for a day. Does not touch state. */
  planDay(input: { gameDay: number; menuRevision: number; seed: string; state: ShopState; context?: ServiceContext }): ServiceDayPlan {
    validateShopState(input.state);
    return this.customers.planDay({
      gameDay: input.gameDay,
      menuRevision: input.menuRevision,
      seed: input.seed,
      reputation: input.state.reputation,
      ...(input.context ? { context: input.context } : {}),
    });
  }

  /**
   * Atomically applies a service day. Idempotent per (gameDay, menuRevision, seed):
   * a second call with the same plan returns the stored result and the same state.
   * Throws (leaving the caller's state untouched) on invalid input or overflow.
   */
  commit(state: ShopState, plan: ServiceDayPlan): SalesCommitOutcome {
    validateShopState(state);
    const outcome = this.customers.commitDay(plan, state);
    const result = outcome.result;
    if (!Number.isSafeInteger(outcome.state.money)) throw new Error("money_overflow");

    let costOfGoods = 0;
    const stockDelta: Record<string, number> = {};
    for (const [ingredientId, used] of Object.entries(result.ingredientConsumed)) {
      costOfGoods += used * (this.unitCosts[ingredientId] ?? 0);
      stockDelta[ingredientId] = -used;
    }
    const servedCount = result.served.reduce((sum, order) => sum + order.quantity, 0);
    const unservedCount = result.unserved.reduce((sum, order) => sum + order.quantity, 0);

    const record: DailySalesRecord = {
      transactionId: result.transactionId,
      gameDay: plan.gameDay,
      revenue: result.revenue,
      costOfGoods,
      profit: result.revenue - costOfGoods,
      servedCount,
      unservedCount,
      stockDelta,
      fameDelta: result.fameDelta,
      reputationDelta: result.reputationDelta,
      feedback: result.feedback,
    };
    return { state: outcome.state, record, code: outcome.code === "applied" ? "applied" : "already_applied" };
  }
}

/** Rejects states that would make stock or money negative or non-integer. */
export function validateShopState(state: ShopState): void {
  if (!isSafeNonNegativeInt(state.money)) throw new Error("invalid_shop_money");
  for (const quantity of Object.values(state.quantities)) {
    if (!isSafeNonNegativeInt(quantity)) throw new Error("invalid_stock_quantity");
  }
  if (!Number.isFinite(state.fame) || state.fame < 0) throw new Error("invalid_shop_fame");
  if (!Number.isFinite(state.reputation) || state.reputation < 0) throw new Error("invalid_shop_reputation");
}
