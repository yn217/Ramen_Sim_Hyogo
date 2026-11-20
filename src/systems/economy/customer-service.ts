import type { TasteScore } from "../cooking/domain.js";

export type ScoreAxis = "umami" | "salt" | "aroma" | "texture";
const SCORE_AXES: readonly ScoreAxis[] = ["umami", "salt", "aroma", "texture"];

export interface CustomerArchetype {
  id: string;
  nameKey: string;
  weights: Partial<Record<ScoreAxis, number>>;
  priceSensitivity: number;
  regionPreferences: string[];
}

export interface MenuItem {
  recipeId: string;
  price: number;
  score: TasteScore;
  /** ingredientId -> amount consumed per served dish. */
  requirements: Record<string, number>;
  /** Optional region tag used only when the active shop location is known. */
  regionId?: string;
  /** Optional seasonal tags; no match bonus is applied unless a rule supplies one. */
  seasons?: readonly string[];
}

export interface Order {
  orderId: string;
  customerTypeId: string;
  recipeId: string;
  quantity: number;
}

export interface ServiceDayPlan {
  gameDay: number;
  menuRevision: number;
  seed: string;
  orders: Order[];
}

export interface ServiceDayResult {
  transactionId: string;
  served: Order[];
  unserved: Order[];
  revenue: number;
  ingredientConsumed: Record<string, number>;
  feedback: Array<{ orderId: string; textKey: string; reputationDelta: number }>;
  fameDelta: number;
  reputationDelta: number;
}

export interface ShopState {
  money: number;
  quantities: Record<string, number>;
  fame: number;
  reputation: number;
  serviceDays: Record<number, ServiceDayResult>;
}

export interface CustomerRules {
  version: string;
  baseCustomers: number;
  maxCustomers: number;
  reputationPerExtraCustomer: number;
  fairPricePerScorePoint: number;
  /** Explicit, versioned preference bonuses. Omitted values mean no contextual bonus. */
  regionPreferenceBonus?: number;
  seasonalPreferenceBonus?: number;
}

export interface ServiceContext {
  regionId?: string;
  seasonId?: string;
}

export const DEFAULT_CUSTOMER_RULES: CustomerRules = {
  version: "customer-rules-v1",
  baseCustomers: 3,
  maxCustomers: 12,
  reputationPerExtraCustomer: 10,
  fairPricePerScorePoint: 1,
  // Context bonuses remain unset until gameplay balance is approved.
};

export function createShopState(money: number): ShopState {
  return { money, quantities: {}, fame: 0, reputation: 0, serviceDays: {} };
}

const isNonNegativeFinite = (value: number): boolean => Number.isFinite(value) && value >= 0;
const clamp = (value: number, min: number, max: number): number => Math.min(max, Math.max(min, value));

/** FNV-1a 32-bit hash of a string. */
function fnv1a(input: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

/** mulberry32 PRNG returning floats in [0, 1). */
function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Satisfaction of an archetype for a menu item, clamped to 0..100. */
/** Axis values are raw flavor sums (~0..10), unlike total (0..100); convert to closeness-to-ideal on 0..100. */
const IDEAL_AXIS: Record<string, number> = { umami: 7, salt: 4, aroma: 6, texture: 6 };
const axisCloseness = (axis: string, value: number): number => clamp(100 - Math.abs(value - (IDEAL_AXIS[axis] ?? 0)) * 15, 0, 100);

export function satisfaction(archetype: CustomerArchetype, item: MenuItem, rules: CustomerRules): number {
  let weightedSum = 0;
  let weightTotal = 0;
  for (const axis of SCORE_AXES) {
    const weight = archetype.weights[axis] ?? 0;
    if (weight > 0) {
      weightedSum += weight * axisCloseness(axis, item.score[axis]);
      weightTotal += weight;
    }
  }
  const base = weightTotal > 0 ? weightedSum / weightTotal : item.score.total;
  const fair = Math.max(1, item.score.total * rules.fairPricePerScorePoint);
  const penalty = (archetype.priceSensitivity * Math.max(0, item.price - fair)) / fair * 100;
  return clamp(base - penalty, 0, 100);
}

function feedbackBand(score: number): { band: "love" | "good" | "meh" | "poor"; delta: number } {
  if (score >= 75) return { band: "love", delta: 2 };
  if (score >= 50) return { band: "good", delta: 1 };
  if (score >= 30) return { band: "meh", delta: 0 };
  return { band: "poor", delta: -1 };
}

function validateArchetype(archetype: CustomerArchetype): void {
  if (!archetype.id) throw new Error("invalid_archetype_id");
  if (!isNonNegativeFinite(archetype.priceSensitivity)) throw new Error("invalid_price_sensitivity");
  for (const axis of SCORE_AXES) {
    const weight = archetype.weights[axis];
    if (weight !== undefined && !isNonNegativeFinite(weight)) throw new Error("invalid_archetype_weight");
  }
}

function validateMenuItem(item: MenuItem): void {
  if (!item.recipeId) throw new Error("invalid_menu_recipe_id");
  if (!Number.isSafeInteger(item.price) || item.price < 0) throw new Error("invalid_menu_price");
  for (const amount of Object.values(item.requirements)) {
    if (!Number.isSafeInteger(amount) || amount < 0) throw new Error("invalid_menu_requirements");
  }
}

function validateRules(rules: CustomerRules): void {
  if (!rules.version) throw new Error("invalid_customer_rules");
  if (!Number.isSafeInteger(rules.baseCustomers) || rules.baseCustomers < 0) throw new Error("invalid_customer_rules");
  if (!Number.isSafeInteger(rules.maxCustomers) || rules.maxCustomers < 0) throw new Error("invalid_customer_rules");
  if (!Number.isSafeInteger(rules.reputationPerExtraCustomer) || rules.reputationPerExtraCustomer < 1) throw new Error("invalid_customer_rules");
  if (!Number.isFinite(rules.fairPricePerScorePoint) || rules.fairPricePerScorePoint <= 0) throw new Error("invalid_customer_rules");
  for (const bonus of [rules.regionPreferenceBonus, rules.seasonalPreferenceBonus]) {
    if (bonus !== undefined && !isNonNegativeFinite(bonus)) throw new Error("invalid_customer_rules");
  }
}

function validatePlanInput(input: { gameDay: number; menuRevision: number; seed: string }): void {
  if (!Number.isSafeInteger(input.gameDay) || input.gameDay < 0) throw new Error("invalid_game_day");
  if (!Number.isSafeInteger(input.menuRevision) || input.menuRevision < 0) throw new Error("invalid_menu_revision");
  if (typeof input.seed !== "string" || input.seed.length === 0) throw new Error("invalid_service_seed");
}

function validateCommitInput(plan: ServiceDayPlan, state: ShopState): void {
  validatePlanInput(plan);
  if (!Array.isArray(plan.orders)) throw new Error("invalid_service_orders");
  const orderIds = new Set<string>();
  for (const order of plan.orders) {
    if (!order || typeof order.orderId !== "string" || !order.orderId.trim()
      || typeof order.customerTypeId !== "string" || !order.customerTypeId.trim()
      || typeof order.recipeId !== "string" || !order.recipeId.trim()
      || !Number.isSafeInteger(order.quantity) || order.quantity <= 0) {
      throw new Error("invalid_service_order");
    }
    if (orderIds.has(order.orderId)) throw new Error("duplicate_service_order_id");
    orderIds.add(order.orderId);
  }
  if (!Number.isSafeInteger(state.money) || state.money < 0) throw new Error("invalid_shop_money");
  if (!Number.isSafeInteger(state.fame) || state.fame < 0) throw new Error("invalid_shop_fame");
  if (!Number.isSafeInteger(state.reputation) || state.reputation < 0) throw new Error("invalid_shop_reputation");
  if (!state.quantities || typeof state.quantities !== "object" || Array.isArray(state.quantities)) throw new Error("invalid_shop_stock");
  for (const quantity of Object.values(state.quantities)) {
    if (!Number.isSafeInteger(quantity) || quantity < 0) throw new Error("invalid_stock_quantity");
  }
  if (!state.serviceDays || typeof state.serviceDays !== "object" || Array.isArray(state.serviceDays)) throw new Error("invalid_service_ledger");
}

function contextualPreference(archetype: CustomerArchetype, item: MenuItem, context: ServiceContext, rules: CustomerRules): number {
  const regionMatch = context.regionId !== undefined
    && item.regionId === context.regionId
    && archetype.regionPreferences.includes(context.regionId);
  const seasonMatch = context.seasonId !== undefined && item.seasons?.includes(context.seasonId);
  return (regionMatch ? rules.regionPreferenceBonus ?? 0 : 0)
    + (seasonMatch ? rules.seasonalPreferenceBonus ?? 0 : 0);
}

export class CustomerService {
  private readonly archetypes: readonly CustomerArchetype[];
  private readonly menu: readonly MenuItem[];
  private readonly rules: CustomerRules;

  constructor(
    archetypes: readonly CustomerArchetype[],
    menu: readonly MenuItem[],
    rules: CustomerRules = DEFAULT_CUSTOMER_RULES,
  ) {
    this.archetypes = structuredClone(archetypes);
    this.menu = structuredClone(menu);
    this.rules = structuredClone(rules);
    validateRules(this.rules);
    const archetypeIds = new Set(this.archetypes.map((archetype) => archetype.id));
    if (archetypeIds.size !== this.archetypes.length) throw new Error("duplicate_archetype_id");
    this.archetypes.forEach(validateArchetype);
    const recipeIds = new Set(this.menu.map((item) => item.recipeId));
    if (recipeIds.size !== this.menu.length) throw new Error("duplicate_menu_recipe_id");
    this.menu.forEach(validateMenuItem);
  }

  planDay(input: { gameDay: number; menuRevision: number; seed: string; reputation?: number; context?: ServiceContext }): ServiceDayPlan {
    validatePlanInput(input);
    const { gameDay, menuRevision, seed } = input;
    const reputation = input.reputation ?? 0;
    if (!Number.isFinite(reputation)) throw new Error("invalid_reputation");
    const context = input.context ?? {};
    const rng = mulberry32(fnv1a(`${this.rules.version}|${gameDay}|${menuRevision}|${seed}`));
    if (this.menu.length === 0 || this.archetypes.length === 0) {
      return { gameDay, menuRevision, seed, orders: [] };
    }
    const jitter = Math.floor(rng() * 3) - 1;
    const rawCount = this.rules.baseCustomers + Math.floor(Math.max(0, reputation) / this.rules.reputationPerExtraCustomer) + jitter;
    const customerCount = clamp(rawCount, 0, this.rules.maxCustomers);

    const orders: Order[] = [];
    for (let i = 0; i < customerCount; i++) {
      const archetype = this.archetypes[Math.floor(rng() * this.archetypes.length)]!;
      let best: MenuItem | undefined;
      let bestScore = -Infinity;
      for (const item of this.menu) {
        // Derive per-customer/item noise independently of menu iteration order.
        const choiceNoise = mulberry32(fnv1a(`${this.rules.version}|${gameDay}|${menuRevision}|${seed}|${i}|${item.recipeId}`))() * 10;
        const choice = satisfaction(archetype, item, this.rules)
          + contextualPreference(archetype, item, context, this.rules)
          + choiceNoise;
        if (choice > bestScore || (choice === bestScore && best !== undefined && item.recipeId < best.recipeId)) {
          bestScore = choice;
          best = item;
        }
      }
      orders.push({ orderId: `${gameDay}-${i}`, customerTypeId: archetype.id, recipeId: best!.recipeId, quantity: 1 });
    }
    return { gameDay, menuRevision, seed, orders };
  }

  commitDay(plan: ServiceDayPlan, state: ShopState): { state: ShopState; result: ServiceDayResult; code: "applied" | "already_applied" } {
    validateCommitInput(plan, state);
    const transactionId = `service:${plan.gameDay}:${plan.menuRevision}:${plan.seed}`;
    const existing = state.serviceDays[plan.gameDay];
    if (existing) {
      if (existing.transactionId === transactionId) return { state, result: structuredClone(existing), code: "already_applied" };
      throw new Error("day_already_committed");
    }

    const menuById = new Map(this.menu.map((item) => [item.recipeId, item]));
    const archetypeById = new Map(this.archetypes.map((archetype) => [archetype.id, archetype]));
    const remaining: Record<string, number> = { ...state.quantities };
    const served: Order[] = [];
    const unserved: Order[] = [];
    const ingredientConsumed: Record<string, number> = {};
    const feedback: ServiceDayResult["feedback"] = [];
    let revenue = 0;
    let fameDelta = 0;
    let reputationDelta = 0;

    for (const order of plan.orders) {
      const item = menuById.get(order.recipeId);
      const archetype = archetypeById.get(order.customerTypeId);
      const requested = order.quantity;
      if (!item || !archetype) {
        unserved.push({ ...order, quantity: requested });
        continue;
      }

      let servable = requested;
      for (const [ingredientId, amount] of Object.entries(item.requirements)) {
        if (amount === 0) continue;
        const stock = remaining[ingredientId] ?? 0;
        servable = Math.min(servable, Math.floor(stock / amount));
      }
      if (servable < requested) unserved.push({ ...order, quantity: requested - servable });
      if (servable === 0) continue;

      for (const [ingredientId, amount] of Object.entries(item.requirements)) {
        const used = amount * servable;
        remaining[ingredientId] = (remaining[ingredientId] ?? 0) - used;
        ingredientConsumed[ingredientId] = (ingredientConsumed[ingredientId] ?? 0) + used;
      }
      served.push({ ...order, quantity: servable });
      revenue += item.price * servable;
      fameDelta += servable;

      const { band, delta } = feedbackBand(satisfaction(archetype, item, this.rules));
      const orderReputation = delta * servable;
      reputationDelta += orderReputation;
      feedback.push({ orderId: order.orderId, textKey: `customer.feedback.${archetype.id}.${band}`, reputationDelta: orderReputation });
    }

    if (![revenue, fameDelta, reputationDelta, state.money + revenue, state.fame + fameDelta, Math.max(0, state.reputation + reputationDelta)].every(Number.isSafeInteger)) {
      throw new Error("service_result_overflow");
    }
    for (const amount of Object.values(ingredientConsumed)) {
      if (!Number.isSafeInteger(amount)) throw new Error("service_result_overflow");
    }

    const result: ServiceDayResult = { transactionId, served, unserved, revenue, ingredientConsumed, feedback, fameDelta, reputationDelta };
    const nextState: ShopState = {
      money: state.money + revenue,
      quantities: { ...state.quantities, ...remaining },
      fame: state.fame + fameDelta,
      reputation: Math.max(0, state.reputation + reputationDelta),
      serviceDays: { ...state.serviceDays, [plan.gameDay]: result },
    };
    return { state: nextState, result: structuredClone(result), code: "applied" };
  }
}
