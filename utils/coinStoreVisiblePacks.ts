import type { CoinStorePack, SubscriptionPlan } from "../components/CoinStoreMobile";
import {
  catalogPriceDisplay,
  comparePackPrice,
  packCardFigures,
  splitCoinStoreOffers,
} from "./coinStoreOffer.ts";
import type { CoinPackForAnalytics } from "./pixelEvents.ts";

export function weeklyPlanToStorePack(plan: SubscriptionPlan): CoinStorePack {
  return {
    id: plan.id,
    coins: plan.coin_value ?? 0,
    price: plan.price,
    name: plan.plan_name,
  };
}

/** Cheapest weekly first. A missing price sorts last, then by id. */
export function comparePlanPrice(
  a: SubscriptionPlan,
  b: SubscriptionPlan,
): number {
  const price = (plan: SubscriptionPlan) => {
    const n = Number(plan.price);
    return Number.isFinite(n) ? n : Number.POSITIVE_INFINITY;
  };
  return price(a) - price(b) || a.id - b.id;
}

/**
 * Weeklies for a non-member, cheapest first. The same plan can arrive in both
 * slots, and a non-finite price would render as ₹0 while still starting a
 * mandate, so both are dropped.
 */
export function uniqueWeeklyPlans(
  isMember: boolean,
  featured?: SubscriptionPlan | null,
  basic?: SubscriptionPlan | null,
): SubscriptionPlan[] {
  if (isMember) return [];
  const seen = new Set<number>();
  return [featured, basic]
    .filter((plan): plan is SubscriptionPlan => plan != null)
    .filter((plan) => Number(plan.price) > 0)
    .sort(comparePlanPrice)
    .filter((plan) => {
      if (seen.has(plan.id)) return false;
      seen.add(plan.id);
      return true;
    });
}

export type StoreCardSurface = "trial" | "weekly" | "coin";

/** Coin-pack rows carry product_id. Subscription rows do not. */
export function isCatalogCoinPack(pack: {
  product_id?: string | null;
}): boolean {
  return typeof pack.product_id === "string" && pack.product_id.trim() !== "";
}

export type StorePendingPurchase = {
  id: number;
  productId?: string;
  surface?: StoreCardSurface;
};

export function pendingPurchaseFromPack(pack: {
  id: number;
  product_id?: string | null;
  purchaseSurface?: StoreCardSurface;
}): StorePendingPurchase {
  const productId =
    typeof pack.product_id === "string" ? pack.product_id.trim() : "";
  const surface =
    pack.purchaseSurface ?? (productId ? "coin" : undefined);
  return {
    id: pack.id,
    ...(productId ? { productId } : {}),
    ...(surface ? { surface } : {}),
  };
}

/** One card. A plan and a coin pack can share a numeric id. */
export function storeCardKey(
  surface: StoreCardSurface,
  pack: { id: number; product_id?: string | null },
): string {
  if (surface === "trial") return "trial";
  if (surface === "weekly") return `weekly:${pack.id}`;
  const product =
    typeof pack.product_id === "string" ? pack.product_id.trim() : "";
  return `coin:${pack.id}:${product}`;
}

/** Same row, not merely the same numeric id. Coin packs and plans reuse ids. */
export function samePendingPurchase(
  pending: StorePendingPurchase | null | undefined,
  pack: { id: number; product_id?: string | null },
  surface?: StoreCardSurface,
): boolean {
  if (pending == null || pending.id !== pack.id) return false;
  if (surface != null && pending.surface != null && pending.surface !== surface) {
    return false;
  }
  const packProduct =
    typeof pack.product_id === "string" ? pack.product_id.trim() : "";
  return (pending.productId ?? "") === packProduct;
}

/**
 * The membership gate belongs to the banner. A weekly or coin row can reuse
 * that plan id, and running the gate on it cancels the purchase.
 */
export function isTrialBannerPurchase(
  pack: { id: number; purchaseSurface?: StoreCardSurface },
  freeTrialPlanId: number | null | undefined,
): boolean {
  if (pack.purchaseSurface === "weekly" || pack.purchaseSurface === "coin") {
    return false;
  }
  if (pack.purchaseSurface === "trial") return true;
  return freeTrialPlanId != null && pack.id === freeTrialPlanId;
}

export function analyticsFlagsForStorePack(
  pack: {
    id: number;
    product_id?: string | null;
    purchaseSurface?: StoreCardSurface;
  },
  featuredWeeklyPlan: SubscriptionPlan | null,
  basicWeeklyPlan: SubscriptionPlan | null,
  freeTrialPlanId?: number | null,
): Pick<
  CoinPackForAnalytics,
  "is_subscription" | "is_limited_plan" | "is_free_trial"
> {
  if (isCatalogCoinPack(pack) || pack.purchaseSurface === "coin") return {};
  // A weekly row can share the trial's id. The banner is the trial; this tap is not.
  if (pack.purchaseSurface === "weekly") {
    if (featuredWeeklyPlan?.id === pack.id) {
      return { is_subscription: true, is_limited_plan: true };
    }
    if (basicWeeklyPlan?.id === pack.id) {
      return { is_subscription: true, is_limited_plan: false };
    }
    return { is_subscription: true };
  }
  if (freeTrialPlanId != null && pack.id === freeTrialPlanId) {
    return { is_subscription: true, is_free_trial: true };
  }
  if (featuredWeeklyPlan?.id === pack.id) {
    return { is_subscription: true, is_limited_plan: true };
  }
  if (basicWeeklyPlan?.id === pack.id) {
    return { is_subscription: true, is_limited_plan: false };
  }
  return {};
}

export function toCoinPackForAnalytics(
  pack: Pick<
    CoinStorePack,
    | "id"
    | "coins"
    | "price"
    | "discountedPrice"
    | "name"
    | "bonus_coins"
    | "bonus"
    | "base_coins"
    | "bonus_percent"
  >,
  flags?: Pick<
    CoinPackForAnalytics,
    "is_subscription" | "is_limited_plan" | "is_free_trial"
  >,
  options?: { catalogOffer?: boolean },
): CoinPackForAnalytics {
  const figures = options?.catalogOffer ? packCardFigures(pack) : null;
  return {
    id: pack.id,
    name: pack.name,
    coins: pack.coins,
    price: catalogPriceDisplay(pack).main,
    bonus_coins: figures ? figures.free : (pack.bonus_coins ?? 0),
    ...(figures
      ? {
          ...(typeof pack.base_coins === "number" && pack.base_coins > 0
            ? { base_coins: pack.base_coins }
            : {}),
          bonus_pct: figures.percent,
        }
      : {}),
    ...(flags?.is_subscription ? { is_subscription: true } : {}),
    ...(flags?.is_limited_plan ? { is_limited_plan: true } : {}),
    ...(flags?.is_free_trial ? { is_free_trial: true } : {}),
  };
}

export function enrichStorePackWithWeeklyPlan(
  pack: CoinStorePack,
  featuredWeeklyPlan: SubscriptionPlan | null,
  basicWeeklyPlan: SubscriptionPlan | null,
): CoinStorePack {
  const keepSurface = (next: CoinStorePack): CoinStorePack =>
    pack.purchaseSurface && next.purchaseSurface !== pack.purchaseSurface
      ? { ...next, purchaseSurface: pack.purchaseSurface }
      : next;
  if (isCatalogCoinPack(pack)) return pack;
  if (featuredWeeklyPlan?.id === pack.id) {
    return keepSurface(weeklyPlanToStorePack(featuredWeeklyPlan));
  }
  if (basicWeeklyPlan?.id === pack.id) {
    return keepSurface(weeklyPlanToStorePack(basicWeeklyPlan));
  }
  return pack;
}

export function storeWeeklyPlans(options: {
  isMember: boolean;
  featuredWeeklyPlan: SubscriptionPlan | null;
  basicWeeklyPlan: SubscriptionPlan | null;
  subscriptionPlans?: SubscriptionPlan[] | null;
  /** Banner already sells this plan. A second row would show a different price. */
  bannerPlanId?: number | null;
  /** This subscription stays even when its numeric id matches the trial banner. */
  keepSubscriptionId?: string | null;
}): SubscriptionPlan[] {
  if (options.isMember) return [];
  const source =
    options.subscriptionPlans && options.subscriptionPlans.length > 0
      ? options.subscriptionPlans
      : [options.featuredWeeklyPlan, options.basicWeeklyPlan];
  const keep = (options.keepSubscriptionId ?? "").trim();
  const seen = new Set<string>();
  return source.flatMap((plan) => {
    if (plan == null || !(Number(plan.price) > 0)) return [];
    const subscriptionId = (plan.subscription_id ?? "").trim();
    if (
      options.bannerPlanId != null &&
      plan.id === options.bannerPlanId &&
      (!keep || subscriptionId !== keep)
    ) {
      return [];
    }
    const key = subscriptionId || `#${plan.id}`;
    if (seen.has(key)) return [];
    seen.add(key);
    return [plan];
  });
}

export function isHighlightedSubscription(
  plan: { subscription_id?: string | null },
  highlightedId: string | null | undefined,
): boolean {
  const wanted = highlightedId?.trim() ?? "";
  if (!wanted) return false;
  return (plan.subscription_id ?? "").trim() === wanted;
}

/**
 * After the intro coin is gone, the highlighted weekly plan is the banner.
 * It leaves the weekly column. A coin banner already on screen keeps every plan in the column.
 * A highlighted id that is not in the list is not invented.
 */
export function splitHighlightedWeeklyBanner<
  T extends { subscription_id?: string | null },
>(
  plans: readonly T[],
  highlightedId: string | null | undefined,
  coinBannerVisible: boolean,
): { banner: T | null; rows: T[] } {
  const rows = [...plans];
  if (coinBannerVisible) return { banner: null, rows };
  const index = rows.findIndex((plan) =>
    isHighlightedSubscription(plan, highlightedId),
  );
  if (index < 0) return { banner: null, rows };
  return {
    banner: rows[index],
    rows: rows.filter((_, planIndex) => planIndex !== index),
  };
}

/**
 * Members do not get the weekly column. The highlighted plan can still be the
 * banner when the intro coin is gone. `plans` must already include that plan
 * (`storeWeeklyPlans` with `isMember: false`).
 */
export function weeklyBannerPresentation<
  T extends { subscription_id?: string | null },
>(options: {
  plans: readonly T[];
  highlightedId: string | null | undefined;
  coinBannerVisible: boolean;
  isMember: boolean;
}): { banner: T | null; rows: T[] } {
  const split = splitHighlightedWeeklyBanner(
    options.plans,
    options.highlightedId,
    options.coinBannerVisible,
  );
  if (!options.isMember) return split;
  return { banner: split.banner, rows: [] };
}

/** Keep every plan. The highlighted id moves to the front when it is already in the list. */
export function highlightedPlanFirst<T extends { subscription_id?: string | null }>(
  plans: T[],
  highlightedId: string | null | undefined,
): T[] {
  const index = plans.findIndex((plan) =>
    isHighlightedSubscription(plan, highlightedId),
  );
  if (index <= 0) return plans;
  return [plans[index], ...plans.slice(0, index), ...plans.slice(index + 1)];
}

function weeklyPlansForStore(options: {
  isMember: boolean;
  featuredWeeklyPlan: SubscriptionPlan | null;
  basicWeeklyPlan: SubscriptionPlan | null;
  subscriptionPlans?: SubscriptionPlan[] | null;
  freeTrialPack?: CoinStorePack | null;
}): SubscriptionPlan[] {
  return storeWeeklyPlans({
    ...options,
    bannerPlanId: options.freeTrialPack?.id,
  });
}

function uniqueCoinPacks(
  packs: Array<CoinStorePack | null | undefined>,
): CoinStorePack[] {
  const seen = new Set<number>();
  const rows: CoinStorePack[] = [];
  for (const pack of packs) {
    if (pack == null || seen.has(pack.id)) continue;
    seen.add(pack.id);
    rows.push(pack);
  }
  return rows;
}

/** Full coin store cards in on-screen order, including weekly plans for non-members. */
export function getVisibleCoinStorePacks(options: {
  isMember: boolean;
  featuredWeeklyPlan: SubscriptionPlan | null;
  basicWeeklyPlan: SubscriptionPlan | null;
  subscriptionPlans?: SubscriptionPlan[] | null;
  timerPack: CoinStorePack | null;
  exclusiveDeals: CoinStorePack[];
  topPlans: CoinStorePack[];
  freeTrialPack?: CoinStorePack | null;
}): CoinStorePack[] {
  const packs: CoinStorePack[] = [];
  if (!options.isMember && options.freeTrialPack) {
    packs.push(options.freeTrialPack);
  }
  for (const plan of weeklyPlansForStore(options)) {
    packs.push(weeklyPlanToStorePack(plan));
  }
  packs.push(
    ...uniqueCoinPacks([
      options.timerPack,
      ...options.exclusiveDeals,
      ...options.topPlans,
    ]),
  );
  return packs;
}

/** Quick recharge cards in on-screen order, including weekly plans for non-members. */
export function getVisibleQuickRechargePacks(options: {
  isMember: boolean;
  featuredWeeklyPlan: SubscriptionPlan | null;
  basicWeeklyPlan: SubscriptionPlan | null;
  subscriptionPlans?: SubscriptionPlan[] | null;
  timerPack: CoinStorePack | null;
  micropacks: CoinStorePack[];
  freeTrialPack?: CoinStorePack | null;
}): CoinStorePack[] {
  const packs: CoinStorePack[] = [];
  if (!options.isMember && options.freeTrialPack) {
    packs.push(options.freeTrialPack);
  }
  for (const plan of weeklyPlansForStore(options)) {
    packs.push(weeklyPlanToStorePack(plan));
  }
  packs.push(...uniqueCoinPacks([options.timerPack, ...options.micropacks]));
  return packs;
}

/** Zintle quick recharge coin rows. The trial banner is rendered separately. */
export function getZintleQuickRechargePacks(options: {
  isMember: boolean;
  timerPack: CoinStorePack | null;
  micropacks: CoinStorePack[];
}): CoinStorePack[] {
  const { isMember, timerPack, micropacks } = options;
  const packs: CoinStorePack[] = [];
  if (isMember && timerPack) packs.push(timerPack);
  const grid =
    isMember && timerPack
      ? micropacks.filter((pack) => pack.id !== timerPack.id)
      : micropacks;
  packs.push(...grid);
  return packs;
}

const ZINTLE_SHEET_ONE_TIME_PREVIEW = 2;

/** Zintle quick recharge is a short sheet: starter, most purchased, then two one-time packs. */
export function getZintleQuickRechargeSheetPacks(options: {
  isMember: boolean;
  timerPack: CoinStorePack | null;
  micropacks: CoinStorePack[];
  featuredWeeklyPlan?: SubscriptionPlan | null;
  basicWeeklyPlan?: SubscriptionPlan | null;
  /** Drop a coin row that would checkout as the trial mandate. */
  freeTrialPlanId?: number | null;
}): CoinStorePack[] {
  const weeklies = uniqueWeeklyPlans(
    options.isMember,
    options.featuredWeeklyPlan,
    options.basicWeeklyPlan,
  ).map(weeklyPlanToStorePack);
  // A weekly or the trial plan can share an id with a coin. That coin must
  // not take Starter or Most Purchased, and it must not sit beside the banner.
  const hiddenIds = new Set(weeklies.map((pack) => pack.id));
  if (options.freeTrialPlanId != null) hiddenIds.add(options.freeTrialPlanId);
  const offers = splitCoinStoreOffers(
    getZintleQuickRechargePacks(options).filter((pack) => !hiddenIds.has(pack.id)),
  );
  const oneTime = [...offers.oneTime]
    .sort(comparePackPrice)
    .slice(0, ZINTLE_SHEET_ONE_TIME_PREVIEW);
  return [
    ...(offers.starter ? [offers.starter] : []),
    ...(offers.mostPurchased ? [offers.mostPurchased] : []),
    ...oneTime,
  ];
}

/**
 * Full Zintle store in the order the screen renders it: trial, starter,
 * most purchased, one-time by price, then weekly plans cheapest first.
 */
export function getZintleVisibleStorePacks(options: {
  isMember: boolean;
  featuredWeeklyPlan: SubscriptionPlan | null;
  basicWeeklyPlan: SubscriptionPlan | null;
  timerPack: CoinStorePack | null;
  exclusiveDeals: CoinStorePack[];
  topPlans: CoinStorePack[];
  freeTrialPack?: CoinStorePack | null;
}): CoinStorePack[] {
  const {
    isMember,
    featuredWeeklyPlan,
    basicWeeklyPlan,
    timerPack,
    exclusiveDeals,
    topPlans,
    freeTrialPack,
  } = options;
  const weeklies = uniqueWeeklyPlans(
    isMember,
    featuredWeeklyPlan,
    basicWeeklyPlan,
  );
  const weeklyIds = new Set(weeklies.map((plan) => plan.id));
  const coins: CoinStorePack[] = [];
  const seen = new Set<number>();
  const pushCoin = (pack: CoinStorePack | null | undefined) => {
    if (pack == null || seen.has(pack.id) || weeklyIds.has(pack.id)) return;
    if (!isMember && freeTrialPack != null && pack.id === freeTrialPack.id) return;
    seen.add(pack.id);
    coins.push(pack);
  };
  pushCoin(timerPack);
  for (const pack of exclusiveDeals) pushCoin(pack);
  for (const pack of topPlans) pushCoin(pack);

  const rows: CoinStorePack[] = [];
  const seenRows = new Set<number>();
  const pushRow = (pack: CoinStorePack | null | undefined) => {
    if (pack == null || seenRows.has(pack.id)) return;
    seenRows.add(pack.id);
    rows.push(pack);
  };
  const offers = splitCoinStoreOffers(coins);
  if (!isMember) pushRow(freeTrialPack);
  pushRow(offers.starter);
  pushRow(offers.mostPurchased);
  for (const pack of [...offers.oneTime].sort(comparePackPrice)) pushRow(pack);
  for (const plan of weeklies) pushRow(weeklyPlanToStorePack(plan));
  return rows;
}
