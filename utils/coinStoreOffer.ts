import type { CoinStorePack } from "../components/CoinStoreMobile";

/** One-time pack quick recharge treats as the ₹100 start-session default. */
export const TIMER_COIN_PRODUCT_ID = "coin_100";
/** One-time pack quick recharge treats as the ₹149 in-call default. */
export const TIMER_COIN_FALLBACK_PRODUCT_ID = "coin_149";

type BonusPack = Pick<
  CoinStorePack,
  | "coins"
  | "bonus_coins"
  | "bonus"
  | "base_coins"
  | "total_coins"
  | "bonus_percent"
> & { price?: number };

function positiveNumber(value: unknown): number | null {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? n : null;
}

function apiNumber(value: unknown): number | undefined {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim()) {
    const n = Number(value);
    if (Number.isFinite(n)) return n;
  }
  return undefined;
}

export type CatalogCoinPackRow = {
  id?: number;
  coin_value?: number | string;
  amount?: number | string;
  discounted_price?: number | string;
  discount_percentage?: number | string;
  currency_symbol?: string;
  bonus_coins?: number | string;
  total_coins?: number | string;
  base_coins?: number | string;
  base_coin_value?: number | string;
  bonus_percent?: number | string;
  bonus_percentage?: number | string;
  percent_bonus?: number | string;
  product_id?: string;
  name?: string;
  icon_url?: string | null;
  is_micropack?: boolean;
  isMicropack?: boolean;
  isBonusPack?: boolean;
  isTrialPack?: boolean;
};

/** Catalog row → store pack. `coins` is the paid `coin_value` shown on the card. */
export function mapCatalogCoinPack(p: CatalogCoinPackRow): CoinStorePack {
  const coinValue = apiNumber(p.coin_value) ?? 0;
  const totalCoins = apiNumber(p.total_coins);
  const bonusCoins = apiNumber(p.bonus_coins) ?? 0;
  const explicitBase = apiNumber(p.base_coins ?? p.base_coin_value);
  const discountedPrice = apiNumber(p.discounted_price);
  const discountPercentage = apiNumber(p.discount_percentage);
  const currencySymbol =
    typeof p.currency_symbol === "string" ? p.currency_symbol.trim() : "";
  return {
    id: p.id as number,
    coins: coinValue,
    price: apiNumber(p.amount) ?? Number.NaN,
    ...(discountedPrice != null ? { discountedPrice } : {}),
    ...(discountPercentage != null ? { discountPercentage } : {}),
    ...(currencySymbol ? { currencySymbol } : {}),
    bonus: bonusCoins,
    bonus_coins: bonusCoins,
    ...(explicitBase != null
      ? { base_coins: explicitBase }
      : totalCoins != null
        ? { base_coins: coinValue }
        : {}),
    ...(totalCoins != null ? { total_coins: totalCoins } : {}),
    bonus_percent: apiNumber(
      p.bonus_percent ?? p.bonus_percentage ?? p.percent_bonus,
    ),
    product_id: p.product_id,
    name: p.name,
    icon_url: p.icon_url ?? null,
    is_micropack: Boolean(p.is_micropack ?? p.isMicropack),
    color: "bg-brand-surface",
    // isBonusPack now means "this pack has bonus coins", which is every
    // normal pack. The percent badge already says that. A generated
    // "Bonus Pack" tag would land on all of them.
    tag: p.isTrialPack
      ? "Trial Pack"
      : (p.is_micropack ?? p.isMicropack)
        ? "Micropack"
        : undefined,
    highlight: p.isBonusPack || false,
  };
}

export type CatalogPriceDisplay = {
  /** Price the row shows as the main number. */
  main: number;
  symbol: string;
  /** Original `amount`, struck through only while a sale price is showing. */
  struck: number | null;
  /** `discount_percentage` as sent. The badge drops the fraction separately. */
  percent: number | null;
};

/**
 * Sale treatment uses the server fields as they arrived.
 * `discounted_price` above 0 is the price shown. Otherwise the row shows
 * `amount` alone. The percent is never derived from the two prices.
 */
export function catalogPriceDisplay(pack: {
  price: number;
  discountedPrice?: number;
  discountPercentage?: number;
  currencySymbol?: string;
}): CatalogPriceDisplay {
  const discounted = pack.discountedPrice;
  const onSale =
    typeof discounted === "number" &&
    Number.isFinite(discounted) &&
    discounted > 0;
  const percent = pack.discountPercentage;
  const list = Number(pack.price);
  const symbol = pack.currencySymbol?.trim();
  return {
    main: onSale ? discounted : list,
    symbol: symbol ? symbol : "₹",
    struck: onSale && Number.isFinite(list) && list > discounted ? list : null,
    percent:
      onSale && typeof percent === "number" && Number.isFinite(percent)
        ? percent
        : null,
  };
}

/**
 * Order coin rows by the price on the pill. A sale sorts by
 * `discounted_price`; every other pack sorts by `amount`.
 */
export function compareCatalogPayPrice(
  a: { id: number; price: number; discountedPrice?: number },
  b: { id: number; price: number; discountedPrice?: number },
): number {
  const pay = (pack: { price: number; discountedPrice?: number }) => {
    const main = catalogPriceDisplay(pack).main;
    return Number.isFinite(main) ? main : Number.POSITIVE_INFINITY;
  };
  return pay(a) - pay(b) || a.id - b.id;
}

/**
 * Badge text for a sale. The fraction is dropped, not rounded: 10.23 and
 * 10.91 both become -10%. A fraction below 1 has no badge.
 */
export function formatDiscountBadge(percent: number): string | null {
  if (!Number.isFinite(percent) || !(percent > 0)) return null;
  const whole = Math.trunc(percent);
  if (whole <= 0) return null;
  return `-${whole}%`;
}

/** Shortest server number, with Indian grouping on the whole part. */
export function formatCatalogNumber(amount: number): string {
  if (!Number.isFinite(amount)) return "0";
  const negative = amount < 0;
  const [whole, frac] = Math.abs(amount).toString().split(".");
  const grouped = Number(whole).toLocaleString("en-IN");
  const body = frac ? `${grouped}.${frac}` : grouped;
  return negative ? `-${body}` : body;
}

/**
 * Marks the one catalog pack whose `product_id` is `highlighted_product_id`.
 * That pack is the top banner. It is not a discount and not a second copy of the row.
 */
function catalogProductId(value: unknown): string {
  if (typeof value === "string") return value.trim();
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  return "";
}

export function markBannerCoinPack<T extends { product_id?: string }>(
  packs: T[],
  highlightedProductId: unknown,
): Array<T & { isBannerPack?: boolean }> {
  const id = catalogProductId(highlightedProductId);
  if (!id) return packs;
  let marked = false;
  return packs.map((pack) => {
    if (marked || catalogProductId(pack.product_id) !== id) return pack;
    marked = true;
    return { ...pack, isBannerPack: true };
  });
}

/** A missing price must not survive as a cached ₹0 pack. */
export function isPurchasableCatalogPack(pack: {
  id?: number;
  price?: number;
}): boolean {
  return (
    typeof pack.id === "number" &&
    Number.isFinite(pack.id) &&
    typeof pack.price === "number" &&
    Number.isFinite(pack.price) &&
    pack.price >= 0
  );
}

/**
 * Packs cached before `total_coins` existed show the base amount as the
 * headline. A bonus without a total is that stale shape.
 */
export function cachedPackHasCatalogTotals(pack: {
  bonus_coins?: number;
  total_coins?: number;
}): boolean {
  const bonus = Number(pack.bonus_coins ?? 0);
  if (!(bonus > 0)) return true;
  return typeof pack.total_coins === "number" && Number.isFinite(pack.total_coins);
}

export function coinBonusAmount(pack: Pick<CoinStorePack, "bonus_coins" | "bonus">): number {
  return positiveNumber(pack.bonus_coins ?? pack.bonus) ?? 0;
}

/**
 * Labels for the coin card.
 * The main number is `coin_value`. `bonus_coins` is the free-coin line.
 * `bonus_percentage` is the badge. Bonus lines are omitted when the catalog
 * does not send a positive value.
 */
export function packCardFigures(pack: BonusPack): {
  coins: number;
  free: number;
  percent: number | null;
} {
  const catalogCoins = Number(pack.coins);
  const givenPercent = positiveNumber(pack.bonus_percent);
  return {
    coins: Number.isFinite(catalogCoins) && catalogCoins > 0 ? catalogCoins : 0,
    free: coinBonusAmount(pack),
    percent:
      givenPercent != null ? Math.round(givenPercent * 100) / 100 : null,
  };
}

/** Coins credited to the wallet. `total_coins` when the catalog sends it. */
export function creditedCoinCount(pack: BonusPack): number {
  const total = positiveNumber(pack.total_coins);
  if (total != null) return total;
  return packCardFigures(pack).coins;
}

function packPrice(pack: CoinStorePack): number {
  const price = Number(pack.price);
  return Number.isFinite(price) ? price : Number.POSITIVE_INFINITY;
}

/**
 * A backend "recommended" name outranks looser words like "best value".
 * Highlight is a fallback only when a single pack is flagged. The catalog
 * now flags every pack that has bonus coins, and that is not a recommendation.
 */
function featuredRank(pack: CoinStorePack, loneHighlight: boolean): number {
  const name = pack.name ?? "";
  if (/recommend/i.test(name)) return 3;
  if (/\b(?:most|best|popular)\b/i.test(name)) return 2;
  return loneHighlight && pack.highlight === true ? 1 : 0;
}

export function comparePackPrice(a: CoinStorePack, b: CoinStorePack): number {
  return packPrice(a) - packPrice(b) || a.id - b.id;
}

/** Starter, then Most Purchased, then one-time rows. `oneTimeLimit` hides the tail. */
export function orderedOfferPacks<T extends CoinStorePack>(
  packs: T[],
  oneTimeLimit?: number | null,
): T[] {
  const split = splitCoinStoreOffers(packs);
  const oneTime = [...split.oneTime].sort(comparePackPrice);
  const shown = oneTimeLimit == null ? oneTime : oneTime.slice(0, oneTimeLimit);
  return [
    ...(split.starter ? [split.starter] : []),
    ...(split.mostPurchased ? [split.mostPurchased] : []),
    ...shown,
  ];
}

/**
 * Named Starter, else the cheapest pack.
 * Most Purchased only when a pack is actually flagged. An ordinary pack stays
 * in the one-time list instead of borrowing the heading.
 */
export function splitCoinStoreOffers<T extends CoinStorePack>(
  packs: T[],
): { starter: T | null; mostPurchased: T | null; oneTime: T[] } {
  if (packs.length === 0) {
    return { starter: null, mostPurchased: null, oneTime: [] };
  }
  const namedStarter = packs.find((pack) => /^starter\b/i.test(pack.name ?? ""));
  const starter =
    namedStarter ??
    packs.reduce((best, pack) => (packPrice(pack) < packPrice(best) ? pack : best));
  const rest = packs.filter((pack) => pack.id !== starter.id);
  const loneHighlight =
    rest.filter((pack) => pack.highlight === true).length === 1;
  const featured = rest.reduce<T | null>((best, pack) => {
    const rank = featuredRank(pack, loneHighlight);
    if (rank === 0) return best;
    if (best == null || rank > featuredRank(best, loneHighlight)) return pack;
    return best;
  }, null);
  return {
    starter,
    mostPurchased: featured,
    oneTime: featured
      ? rest.filter((pack) => pack.id !== featured.id)
      : rest,
  };
}
