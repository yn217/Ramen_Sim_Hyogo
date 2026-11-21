/**
 * BALSIM01 headless balance simulator (pure domain, no renderer or timing).
 *
 * Drives the real day loop (DAY01: createCalendar, advancePhase, runNightService,
 * closeDay) with the real economy (ECO01 ShopSimulation over CUSTOMER01) and the
 * real prototype cooking evaluator. Only the purchasing strategy is simulated here.
 *
 * Interpretation notes:
 * - Stock is held in reference portions. Unit cost is costCoinsPerReference per portion.
 * - TRADE01 (procurement-service, basic-stock-restock) is GameState-based and is not
 *   reused. The simulator applies the same integer, all-or-nothing purchase rule at the
 *   ShopState level, and records every spend in a ledger.
 * - The default strategy does not use rescue and reports stalled economies as soft locks.
 *   The explicit daily-rescue strategy uses BasicStockRestockService for its draft
 *   top-ranked-menu recovery target; rescue grants stock only and never money.
 * - Festival tier thresholds are draft values (contest-judge notes say they are not
 *   authored yet) and are reported as a warning.
 * - Same catalog, config, scenario and commit always give an identical report.
 *   The report contains no timestamps.
 */
import { advancePhase, closeDay, createCalendar, type CalendarState } from "../day/game-calendar.js";
import { runNightService } from "../day/day-cycle.js";
import { ContestJudge, type ContestDefinition } from "../economy/contest-judge.js";
import {
  DEFAULT_CUSTOMER_RULES,
  createShopState,
  type CustomerArchetype,
  type MenuItem,
  type ShopState,
} from "../economy/customer-service.js";
import { DEFAULT_PRICING_RULES, ShopSimulation, validateShopState } from "../economy/shop-simulation.js";
import type { PrototypeCatalogue, PrototypeRules } from "../cooking/prototype/index.js";
import { emptyRecipe } from "../cooking/domain.js";
import type { GameState } from "../../core/state/types.js";
import { createInventory } from "../ingredients/inventory.js";
import { BasicStockRestockService } from "../trade/basic-stock-restock.js";
import { fingerprint, fnv1a, mulberry32 } from "./determinism.js";
import { generateRecipePool, MAX_RECIPE_POOL_SIZE, toMenuItem, type PoolEntry } from "./recipe-pool.js";

export const STRATEGY_FAIR_PRICE_TOP_MENU = "fair_price_top_menu";
export const STRATEGY_FAIR_PRICE_TOP_MENU_WITH_RESCUE = "fair_price_top_menu_with_daily_rescue";
const KNOWN_STRATEGIES: readonly string[] = [STRATEGY_FAIR_PRICE_TOP_MENU, STRATEGY_FAIR_PRICE_TOP_MENU_WITH_RESCUE];
const MAX_GAME_DAYS = 365;
/** Draft thresholds: a bulk recipe dominates when at least half of the top-10 use this many topping portions. */
const BULK_PORTIONS = 6;
const BULK_DOMINANCE_SHARE = 0.5;
/** Draft threshold: warn when more than this share of pool scores sit at the 0 or 100 bounds. */
const SATURATION_SHARE = 0.2;

export interface BalanceScenario {
  id: string;
  seed: number;
  gameDays: number;
  initialMoney: number;
  scenarioFlags: string[];
  strategyId: string;
}

export interface SimulationConfig {
  schemaVersion: 1;
  status: string;
  simulationRulesVersion: string;
  /** Scored sample size for the distribution report; also the candidate menu pool size. */
  poolSize: number;
  /** Topping portion grid for scoring-only recipes (fractional allowed). */
  scoringPortionGrid: number[];
  /** Whole-portion grid for menu candidates, which need integer stock. */
  menuPortionGrid: number[];
  menuSize: number;
  /** Days of demand covered by one restock visit, per menu ingredient. */
  restockTargetDishes: number;
  /** Festival every N game days. 0 disables festivals. */
  festivalIntervalDays: number;
  festival: ContestDefinition;
  archetypes: CustomerArchetype[];
  scenarios: BalanceScenario[];
}

export interface BalanceSimulationInput {
  catalogue: PrototypeCatalogue;
  rules: PrototypeRules;
  config: SimulationConfig;
  scenario: BalanceScenario;
}

export interface SimulationReport {
  reportVersion: 1;
  measurement: {
    scenarioId: string;
    seed: number;
    gameDays: number;
    initialMoney: number;
    scenarioFlags: string[];
    strategyId: string;
    rulesVersion: string;
    dataHash: string;
  };
  rulesVersion: string;
  scenarioId: string;
  seed: number;
  completedDays: number;
  softLocks: number;
  stalledDays: number;
  failedServiceDays: number;
  negativeInventory: number;
  invariantViolations: number;
  medianMoney: number;
  finalMoney: number;
  purchases: number;
  purchaseSpend: number;
  rescueDays: number;
  rescueUnits: number;
  revenue: number;
  costOfGoods: number;
  profit: number;
  servedCount: number;
  unservedCount: number;
  stockoutDays: number;
  reputation: number;
  fame: number;
  recipesScored: number;
  menuCandidates: number;
  scoreDistribution: Record<string, number>;
  scoreSaturationShare: number;
  bulkDominanceShare: number;
  festivalOutcomes: Record<"champion" | "finalist" | "encouraged", number>;
  festivalEntries: number;
  festivalWithoutEntry: number;
  warnings: string[];
}

const isSafeNonNegative = (value: unknown): value is number => Number.isSafeInteger(value) && (value as number) >= 0;

export function validateScenario(scenario: BalanceScenario): void {
  if (!scenario.id) throw new Error("invalid_scenario:id");
  if (!isSafeNonNegative(scenario.seed)) throw new Error("invalid_scenario:seed");
  if (!Number.isSafeInteger(scenario.gameDays) || scenario.gameDays < 1 || scenario.gameDays > MAX_GAME_DAYS) throw new Error("invalid_scenario:gameDays");
  if (!isSafeNonNegative(scenario.initialMoney)) throw new Error("invalid_scenario:initialMoney");
  if (!KNOWN_STRATEGIES.includes(scenario.strategyId)) throw new Error(`unknown_strategy:${scenario.strategyId}`);
  if (!Array.isArray(scenario.scenarioFlags)) throw new Error("invalid_scenario:scenarioFlags");
}

export function validateConfig(config: SimulationConfig): void {
  if (config.schemaVersion !== 1) throw new Error("invalid_config:schemaVersion");
  if (!Number.isSafeInteger(config.poolSize) || config.poolSize < 1 || config.poolSize > MAX_RECIPE_POOL_SIZE) throw new Error("invalid_config:poolSize");
  if (!Array.isArray(config.scoringPortionGrid) || config.scoringPortionGrid.length === 0 || config.scoringPortionGrid.some((p) => !(Number.isFinite(p) && p > 0))) {
    throw new Error("invalid_config:scoringPortionGrid");
  }
  if (!Array.isArray(config.menuPortionGrid) || config.menuPortionGrid.length === 0 || config.menuPortionGrid.some((p) => !Number.isSafeInteger(p) || p < 1)) {
    throw new Error("invalid_config:menuPortionGrid");
  }
  if (!Number.isSafeInteger(config.menuSize) || config.menuSize < 1 || config.menuSize > config.poolSize) throw new Error("invalid_config:menuSize");
  if (!Number.isSafeInteger(config.restockTargetDishes) || config.restockTargetDishes < 1) throw new Error("invalid_config:restockTargetDishes");
  if (!Number.isSafeInteger(config.festivalIntervalDays) || config.festivalIntervalDays < 0) throw new Error("invalid_config:festivalIntervalDays");
  if (config.archetypes.length === 0) throw new Error("invalid_config:archetypes");
}

/** Lower median for even-length inputs, so the value is always a real observed money amount. */
function lowerMedian(values: readonly number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor((sorted.length - 1) / 2)]!;
}

function scoreBucket(score: number): string {
  if (score >= 100) return "100";
  const low = Math.floor(score / 10) * 10;
  return `${low}-${low + 9}`;
}

const BUCKET_KEYS = ["0-9", "10-19", "20-29", "30-39", "40-49", "50-59", "60-69", "70-79", "80-89", "90-99", "100"];

/** Restocks each menu ingredient toward targetDishes days of demand, cheapest-first by id, spending only what is held. */
function restock(shop: ShopState, menu: readonly MenuItem[], unitCosts: Readonly<Record<string, number>>, targetDishes: number): { state: ShopState; spent: number; bought: number } {
  const needed: Record<string, number> = {};
  for (const item of menu) {
    for (const [ingredientId, amount] of Object.entries(item.requirements)) {
      needed[ingredientId] = Math.max(needed[ingredientId] ?? 0, amount);
    }
  }
  let money = shop.money;
  let spent = 0;
  let bought = 0;
  const quantities: Record<string, number> = { ...shop.quantities };
  for (const ingredientId of Object.keys(needed).sort()) {
    const target = targetDishes * needed[ingredientId]!;
    const have = quantities[ingredientId] ?? 0;
    const deficit = Math.max(0, target - have);
    const unit = unitCosts[ingredientId] ?? 0;
    const affordable = unit > 0 ? Math.min(deficit, Math.floor(money / unit)) : deficit;
    if (affordable <= 0) continue;
    quantities[ingredientId] = have + affordable;
    money -= affordable * unit;
    spent += affordable * unit;
    bought += affordable;
  }
  return { state: { ...shop, money, quantities }, spent, bought };
}

export function runBalanceSimulation(input: BalanceSimulationInput): SimulationReport {
  const { catalogue, rules, config, scenario } = input;
  validateConfig(config);
  validateScenario(scenario);

  const scoringPool: PoolEntry[] = generateRecipePool(catalogue, rules, config.poolSize, mulberry32(fnv1a(`score|${scenario.seed}`)), config.scoringPortionGrid);
  const menuPool: PoolEntry[] = generateRecipePool(catalogue, rules, config.poolSize, mulberry32(fnv1a(`pool|${scenario.seed}`)), config.menuPortionGrid);
  const ranked = [...menuPool].sort((a, b) =>
    b.evaluation.scores.taste !== a.evaluation.scores.taste
      ? b.evaluation.scores.taste - a.evaluation.scores.taste
      : a.recipe.id < b.recipe.id ? -1 : a.recipe.id > b.recipe.id ? 1 : 0,
  );
  const menuEntries = ranked.slice(0, config.menuSize);
  const menu = menuEntries.map(toMenuItem);
  const menuById = new Map(menu.map((item) => [item.recipeId, item]));
  const unitCosts: Record<string, number> = Object.fromEntries(catalogue.ingredients.map((item) => [item.id, item.costCoinsPerReference]));
  const sim = new ShopSimulation({ menu, archetypes: config.archetypes, ingredientUnitCosts: unitCosts });
  const minDishCost = Math.min(...menu.map((item) => Object.entries(item.requirements).reduce((sum, [id, amount]) => sum + amount * (unitCosts[id] ?? 0), 0)));

  const seedText = String(scenario.seed);
  const menuRevision = 1;
  let calendar: CalendarState = createCalendar(1);
  let shop: ShopState = createShopState(scenario.initialMoney);
  let spent = 0;
  let purchases = 0;
  let rescueDays = 0;
  let rescueUnits = 0;
  let revenue = 0;
  let costOfGoods = 0;
  let servedCount = 0;
  let unservedCount = 0;
  let stockoutDays = 0;
  let softLocks = 0;
  let stalledDays = 0;
  let failedServiceDays = 0;
  let negativeInventory = 0;
  let invariantViolations = 0;
  let festivalEntries = 0;
  let festivalWithoutEntry = 0;
  const festivalOutcomes = { champion: 0, finalist: 0, encouraged: 0 };
  const moneyByDay: number[] = [];
  let completedDays = 0;
  const usesRescue = scenario.strategyId === STRATEGY_FAIR_PRICE_TOP_MENU_WITH_RESCUE;
  // The top-ranked menu recipe is an explicit draft recovery target for this scenario.
  // It exercises the same idempotent, non-tradeable rescue service used by gameplay.
  const rescue = usesRescue ? new BasicStockRestockService({
    schemaVersion: 1,
    requiredRecipeQuantities: menu[0]!.requirements,
  }) : undefined;
  const rescueState: GameState = {
    schemaVersion: 1,
    contentVersion: "balance-simulation",
    gameDay: 1,
    inventory: createInventory(scenario.initialMoney),
    recipe: emptyRecipe(),
    recipeRevision: 0,
    catalog: { offers: {}, ingredients: {}, techniques: {} },
    tasting: {},
    appliedCommands: {},
  };

  for (let day = 1; day <= scenario.gameDays; day++) {
    const toResearch = advancePhase(calendar, { requestId: `research:${day}`, gameDay: day, expected: "explore" });
    if (!toResearch.ok) {
      softLocks++;
      break;
    }
    calendar = toResearch.state;

    const restocked = restock(shop, menu, unitCosts, config.restockTargetDishes);
    shop = restocked.state;
    spent += restocked.spent;
    purchases += restocked.bought;

    if (rescue) {
      rescueState.gameDay = day;
      rescueState.inventory.money = shop.money;
      rescueState.inventory.quantities = { ...shop.quantities };
      const recovered = rescue.apply(rescueState, day);
      if (!recovered.result.ok) {
        invariantViolations++;
      } else {
        const grant = recovered.result.code === "restocked" ? recovered.result.quantities : {};
        rescueDays += recovered.result.code === "restocked" ? 1 : 0;
        rescueUnits += Object.values(grant).reduce((sum, quantity) => sum + quantity, 0);
        Object.assign(rescueState, recovered.state);
        shop = { ...shop, money: rescueState.inventory.money, quantities: { ...rescueState.inventory.quantities } };
      }
    }

    const toService = advancePhase(calendar, { requestId: `service:${day}`, gameDay: day, expected: "research" });
    if (!toService.ok) {
      softLocks++;
      break;
    }
    calendar = toService.state;

    const outcome = runNightService(calendar, shop, sim, { seed: seedText, menuRevision });
    if (outcome.code !== "applied" || !outcome.record) {
      softLocks++;
      break;
    }
    calendar = outcome.calendar;
    shop = outcome.shop;
    if (rescue) {
      rescueState.inventory.money = shop.money;
      rescueState.inventory.quantities = { ...shop.quantities };
      // The shop simulator consumes aggregate stock; conservatively treat consumed
      // units as rescue stock first so the non-tradeable ledger never exceeds stock.
      for (const [id, quantity] of Object.entries(rescueState.inventory.nonTradeableQuantities ?? {})) {
        rescueState.inventory.nonTradeableQuantities![id] = Math.min(quantity, shop.quantities[id] ?? 0);
      }
    }
    const record = outcome.record;
    if (record.serviceStatus === "failed") {
      failedServiceDays++;
      softLocks++;
    } else {
      revenue += record.revenue;
      costOfGoods += record.costOfGoods;
      servedCount += record.servedCount;
      unservedCount += record.unservedCount;
      if (record.unservedCount > 0) stockoutDays++;
    }

    // Re-running the same service must be a no-op (no duplicate reward).
    const replay = runNightService(calendar, shop, sim, { seed: seedText, menuRevision });
    if (replay.code !== "already_applied" || replay.shop.money !== shop.money) invariantViolations++;

    if (config.festivalIntervalDays > 0 && day % config.festivalIntervalDays === 0) {
      const served = shop.serviceDays[day]?.served ?? [];
      const topServed = [...served].sort((a, b) => b.quantity - a.quantity || (a.recipeId < b.recipeId ? -1 : 1))[0];
      const entry = topServed ? menuById.get(topServed.recipeId) : undefined;
      if (entry) {
        const judge = new ContestJudge(config.festival);
        const result = judge.submit({
          submissionId: `festival:${day}:${entry.recipeId}`,
          contestId: config.festival.id,
          tasteScore: { total: entry.score.total },
        });
        festivalOutcomes[result.tier]++;
        festivalEntries++;
      } else {
        festivalWithoutEntry++;
      }
    }

    const closed = closeDay(calendar, { transactionId: record.salesTransactionId ?? `failed:${day}`, gameDay: day });
    if (!closed.ok) {
      softLocks++;
      break;
    }
    calendar = closed.state;
    completedDays++;

    try {
      validateShopState(shop);
    } catch {
      invariantViolations++;
    }
    negativeInventory += Object.values(shop.quantities).filter((quantity) => quantity < 0).length;
    if (shop.money !== scenario.initialMoney + revenue - spent) invariantViolations++;

    const canServeAnyItem = menu.some((item) => Object.entries(item.requirements).every(([id, amount]) => (shop.quantities[id] ?? 0) >= amount));
    if (shop.money < minDishCost && !canServeAnyItem) {
      stalledDays++;
      // Rescue is attempted again at the next day's start; this is a stall, not a
      // terminal soft lock. The rescue itself never grants money.
      if (!rescue) softLocks++;
    }
    moneyByDay.push(shop.money);
  }

  const scores = scoringPool.map((entry) => entry.evaluation.scores.taste);
  const scoreDistribution: Record<string, number> = Object.fromEntries(BUCKET_KEYS.map((key) => [key, 0]));
  for (const score of scores) scoreDistribution[scoreBucket(score)]! += 1;
  const saturated = scores.filter((score) => score <= 0 || score >= 100).length;
  const scoreSaturationShare = scores.length === 0 ? 0 : saturated / scores.length;
  const top10 = [...scoringPool]
    .sort((a, b) => b.evaluation.scores.taste - a.evaluation.scores.taste || (a.recipe.id < b.recipe.id ? -1 : a.recipe.id > b.recipe.id ? 1 : 0))
    .slice(0, 10);
  const bulkDominanceShare = top10.length === 0 ? 0 : top10.filter((entry) => entry.toppingPortions >= BULK_PORTIONS).length / top10.length;

  const warnings: string[] = [];
  if (softLocks > 0) warnings.push(`soft_locks:${softLocks}`);
  if (invariantViolations > 0) warnings.push(`invariant_violations:${invariantViolations}`);
  if (negativeInventory > 0) warnings.push(`negative_inventory:${negativeInventory}`);
  if (scoreSaturationShare > SATURATION_SHARE) warnings.push(`score_saturation:${scoreSaturationShare.toFixed(3)}`);
  if (bulkDominanceShare >= BULK_DOMINANCE_SHARE) warnings.push(`bulk_dominance:${bulkDominanceShare.toFixed(2)}`);
  if (config.festivalIntervalDays > 0) warnings.push("festival_thresholds_draft");
  if (festivalWithoutEntry > 0) warnings.push(`festival_without_entry:${festivalWithoutEntry}`);
  if (scenario.scenarioFlags.length > 0) warnings.push(`scenario_flags_unused:${scenario.scenarioFlags.join(",")}`);

  // Scenarios are excluded so that adding a scenario does not change the data fingerprint of other reports.
  const { scenarios: _scenarios, ...dataConfig } = config;
  const dataHash = fingerprint({ catalogue, rules, config: dataConfig });
  const rulesVersion = [config.simulationRulesVersion, rules.rulesVersion, DEFAULT_CUSTOMER_RULES.version, DEFAULT_PRICING_RULES.version].join("+");

  return {
    reportVersion: 1,
    measurement: {
      scenarioId: scenario.id,
      seed: scenario.seed,
      gameDays: scenario.gameDays,
      initialMoney: scenario.initialMoney,
      scenarioFlags: [...scenario.scenarioFlags],
      strategyId: scenario.strategyId,
      rulesVersion,
      dataHash,
    },
    rulesVersion,
    scenarioId: scenario.id,
    seed: scenario.seed,
    completedDays,
    softLocks,
    stalledDays,
    failedServiceDays,
    negativeInventory,
    invariantViolations,
    medianMoney: lowerMedian(moneyByDay),
    finalMoney: shop.money,
    purchases,
    purchaseSpend: spent,
    rescueDays,
    rescueUnits,
    revenue,
    costOfGoods,
    profit: revenue - costOfGoods,
    servedCount,
    unservedCount,
    stockoutDays,
    reputation: shop.reputation,
    fame: shop.fame,
    recipesScored: scoringPool.length,
    menuCandidates: menuPool.length,
    scoreDistribution,
    scoreSaturationShare,
    bulkDominanceShare,
    festivalOutcomes,
    festivalEntries,
    festivalWithoutEntry,
    warnings,
  };
}

/** Public name listed in data/implementation/module-registry.json (BALSIM01 public_api). */
export const BalanceSimulator = { run: runBalanceSimulation };

/** Markdown summary of one or more reports. Pure string output, no rendering. */
export function formatReportMarkdown(reports: readonly SimulationReport[]): string {
  const lines = [
    "# BALSIM01 balance simulation",
    "",
    "| scenario | seed | days | completed | soft locks | invariant violations | negative inventory | median money | revenue | profit | stockout days | rescue days | rescue units | reputation | fame |",
    "| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |",
  ];
  for (const r of reports) {
    lines.push(`| ${r.scenarioId} | ${r.seed} | ${r.measurement.gameDays} | ${r.completedDays} | ${r.softLocks} | ${r.invariantViolations} | ${r.negativeInventory} | ${r.medianMoney} | ${r.revenue} | ${r.profit} | ${r.stockoutDays} | ${r.rescueDays} | ${r.rescueUnits} | ${r.reputation} | ${r.fame} |`);
  }
  for (const r of reports) {
    lines.push("", `## ${r.scenarioId}`, "", `- rulesVersion: \`${r.rulesVersion}\``, `- dataHash: \`${r.measurement.dataHash}\``, `- initialMoney: ${r.measurement.initialMoney}`, `- scenarioFlags: ${r.measurement.scenarioFlags.length ? r.measurement.scenarioFlags.join(", ") : "none"}`, `- recipesScored: ${r.recipesScored}`, `- rescuePolicy: ${r.measurement.strategyId === STRATEGY_FAIR_PRICE_TOP_MENU_WITH_RESCUE ? "draft top-ranked menu recipe; see strategyId" : "disabled"}`, `- festivalOutcomes: champion ${r.festivalOutcomes.champion}, finalist ${r.festivalOutcomes.finalist}, encouraged ${r.festivalOutcomes.encouraged}`);
    lines.push(`- warnings: ${r.warnings.length ? r.warnings.join("; ") : "none"}`);
  }
  return `${lines.join("\n")}\n`;
}
