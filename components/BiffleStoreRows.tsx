import React from "react";
import {
  BIFFLE_BANNER_COIN_LEFT_SRC,
  BIFFLE_BANNER_COIN_RIGHT_SRC,
} from "../utils/coinStoreAssets";
import {
  catalogPriceDisplay,
  formatCatalogNumber,
  formatDiscountBadge,
} from "../utils/coinStoreOffer";
import { BiffleCoinIcon } from "./BiffleCoinIcon";
import { useDayCountdown, type CoinStorePack } from "./CoinStoreMobile";
import { PressableCard } from "./PressableCard";
import {
  storeCardKey,
  type StoreCardSurface,
} from "../utils/coinStoreVisiblePacks";
import {
  biffleIntroVisible,
  sameProductId,
  type StoreIntroCard,
} from "../utils/freeTrialOffer";

export type BifflePackTone = "weekly" | "exclusive" | "top";

export function formatBiffleRupee(amount: number): string {
  const n = Number(amount);
  if (!Number.isFinite(n)) return "₹0";
  const digits = Number.isInteger(n)
    ? n.toLocaleString("en-IN")
    : n.toLocaleString("en-IN", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      });
  return `₹${digits}`;
}

/** Prefix a server amount with the pack's own currency symbol. */
export function formatBiffleAmount(amount: number, symbol: string): string {
  return `${symbol}${formatCatalogNumber(amount)}`;
}

export function formatBiffleCoins(n: number): string {
  const v = Number(n);
  if (!Number.isFinite(v)) return "0";
  return Number.isInteger(v) ? String(v) : String(Math.round(v));
}

export function formatBiffleBalance(balance: number): string {
  if (!Number.isFinite(balance)) return "0";
  const n = Number.isInteger(balance) ? balance : Math.round(balance);
  return n.toLocaleString("en-IN");
}

const ROW_BG: Record<BifflePackTone, string> = {
  weekly: "bg-[#E7F6EC]",
  exclusive: "bg-[#FFF6F1]",
  top: "bg-[#F4F1EC]",
};

const PILL: Record<BifflePackTone, string> = {
  weekly: "bg-[#22C55E] text-white",
  exclusive: "bg-[#4C1D6B] text-white",
  top: "bg-[#E6E1D8] text-[#3F3A34]",
};

export function BiffleSectionTitle({ children }: { children: React.ReactNode }) {
  return (
    <h2 className="text-[16px] font-semibold leading-5 text-[#1F2937]">
      {children}
    </h2>
  );
}

export function BiffleBalanceLabel({
  balance,
  size = "compact",
}: {
  balance: number;
  /** Compact sits in the quick recharge header. Large is the coin store header. */
  size?: "compact" | "large";
}) {
  const large = size === "large";
  return (
    <span
      className={`inline-flex shrink-0 items-center whitespace-nowrap rounded-full border border-[#D1D5DB] ${
        large ? "gap-2 py-1.5 pl-1.5 pr-4" : "gap-1 py-1 pl-1 pr-2.5"
      }`}
    >
      <BiffleCoinIcon className={large ? "h-9 w-9 shrink-0" : "h-6 w-6 shrink-0"} />
      <span
        className={`font-semibold tabular-nums leading-none text-[#1F2937] ${
          large ? "text-[28px]" : "text-[16px]"
        }`}
      >
        {formatBiffleBalance(balance)}
        <span className="sr-only"> coins</span>
      </span>
    </span>
  );
}

export function HighlightedCoinBanner({
  pack,
  mode = "exclusive",
  disabled,
  busyLabel = null,
  onBuy,
}: {
  pack: Pick<
    CoinStorePack,
    | "coins"
    | "price"
    | "discountedPrice"
    | "discountPercentage"
    | "currencySymbol"
  >;
  /** Weekly plan that replaced the intro coin. Same timer, no sale strike. */
  mode?: "exclusive" | "weekly";
  disabled: boolean;
  busyLabel?: string | null;
  onBuy: () => void;
}) {
  const clock = useDayCountdown();
  const price = catalogPriceDisplay(pack);
  const badge =
    mode === "exclusive" && price.percent != null
      ? formatDiscountBadge(price.percent)
      : null;
  const weekly = mode === "weekly";
  return (
    <PressableCard
      onClick={onBuy}
      disabled={disabled}
      busyLabel={busyLabel}
      className="relative flex min-h-[112px] w-full shrink-0 items-center justify-center overflow-hidden rounded-[10px] bg-[linear-gradient(168.54deg,#CB03D7_29.75%,#FF9137_80.259%)] px-14 py-2.5 font-figtree text-white"
    >
      <img
        src={BIFFLE_BANNER_COIN_LEFT_SRC}
        alt=""
        width={98}
        height={100}
        draggable={false}
        className="pointer-events-none absolute -bottom-1 -left-8 h-[108px] w-auto max-w-none"
      />
      <img
        src={BIFFLE_BANNER_COIN_RIGHT_SRC}
        alt=""
        width={104}
        height={100}
        draggable={false}
        className="pointer-events-none absolute -bottom-1 -right-8 h-[108px] w-auto max-w-none"
      />
      <span className="relative z-[1] flex w-full min-w-0 max-w-full flex-col items-center gap-1 text-center">
        <span className="flex max-w-full flex-nowrap items-center justify-center gap-1.5 text-[15px] font-semibold leading-none tracking-wide">
          {badge ? (
            <span className="whitespace-nowrap text-[#FFE08A]">
              {badge} off
            </span>
          ) : null}
          <span
            className={
              weekly
                ? "whitespace-nowrap text-[13px] tracking-normal"
                : "whitespace-nowrap"
            }
          >
            {weekly ? "Limited Time Weekly Offer" : "Exclusive Offer"}
          </span>
        </span>
        <span className="flex w-full min-w-0 max-w-full flex-wrap items-center justify-center gap-x-1.5 gap-y-1 text-[18px] font-semibold leading-none">
          <span className="inline-flex items-center gap-1">
            <BiffleCoinIcon className="h-6 w-6 shrink-0" />
            <span className="font-extrabold">{formatBiffleCoins(pack.coins)}</span>
            {" Coins for"}
          </span>
          <span className="inline-flex max-w-full flex-wrap items-center justify-center gap-x-1.5 rounded-full bg-white px-2.5 py-1 text-[22px] font-extrabold leading-none text-[#9D174D] shadow-[0_4px_12px_rgba(80,0,40,0.18)]">
            <span className="whitespace-nowrap">
              {formatBiffleAmount(price.main, price.symbol)}
              {weekly ? " only" : ""}
            </span>
            {!weekly && price.struck != null ? (
              <span className="whitespace-nowrap text-[15px] font-medium line-through decoration-2">
                <span className="sr-only">was </span>
                {formatBiffleAmount(price.struck, price.symbol)}
              </span>
            ) : null}
          </span>
        </span>
        <span className="inline-flex items-center rounded-full bg-[#1A1208]/55 px-3 py-1.5 text-[13px] font-semibold leading-none tracking-wide text-white">
          {clock.hours} H : {clock.minutes} M
        </span>
      </span>
    </PressableCard>
  );
}

export function BiffleStorePackRow({
  pack,
  tone,
  disabled,
  busyLabel = null,
  highlighted = false,
  onBuy,
}: {
  pack: Pick<
    CoinStorePack,
    "coins" | "price" | "discountedPrice" | "discountPercentage" | "currencySymbol"
  >;
  tone: BifflePackTone;
  disabled: boolean;
  busyLabel?: string | null;
  highlighted?: boolean;
  onBuy: () => void;
}) {
  const price = catalogPriceDisplay(pack);
  const discountBadge =
    price.percent != null ? formatDiscountBadge(price.percent) : null;
  return (
    <PressableCard
      onClick={onBuy}
      disabled={disabled}
      busyLabel={busyLabel}
      className={`flex min-h-16 w-full items-center justify-between gap-2 rounded-2xl px-4 py-2 text-left ${ROW_BG[tone]}${highlighted ? " ring-2 ring-[#7C3AED]" : ""}`}
    >
      <span className="flex shrink-0 items-center gap-2 text-[20px] font-bold leading-none text-[#1F2937]">
        {highlighted ? <span className="sr-only">Highlighted plan. </span> : null}
        <BiffleCoinIcon className="h-7 w-7 shrink-0" />
        <span>{formatBiffleCoins(pack.coins)}</span>
      </span>
      <span className="flex min-w-0 flex-1 flex-wrap items-center justify-end gap-x-1.5 gap-y-1">
        {discountBadge ? (
          <span className="inline-flex h-6 shrink-0 items-center whitespace-nowrap rounded-full bg-[#FEE2E2] px-1.5 text-[11px] font-semibold tabular-nums leading-none text-[#B91C1C]">
            {discountBadge}
            <span className="sr-only"> off</span>
          </span>
        ) : null}
        <span
          className={`inline-flex min-h-8 min-w-[4.5rem] max-w-full flex-wrap items-center justify-center gap-x-1.5 rounded-full px-3.5 py-1 text-[14px] font-semibold tabular-nums ${PILL[tone]}`}
        >
          <span className="whitespace-nowrap">{formatBiffleAmount(price.main, price.symbol)}</span>
          {price.struck != null ? (
            <span className="whitespace-nowrap text-[12px] font-medium line-through decoration-2">
              <span className="sr-only">was </span>
              {formatBiffleAmount(price.struck, price.symbol)}
            </span>
          ) : null}
        </span>
      </span>
    </PressableCard>
  );
}

/** Intro card for the coin-pack → weekly sequence. The catalog banner already sells the same coin. */
export function BiffleIntroSlot({
  card,
  bannerProductId,
  rowDisabled,
  busyLabelFor,
  onBuy,
}: {
  card: StoreIntroCard | null;
  bannerProductId?: string | null;
  rowDisabled: (key: string) => boolean;
  busyLabelFor: (key: string) => string | null;
  onBuy: (pack: CoinStorePack, surface: StoreCardSurface) => void;
}) {
  if (card?.kind !== "coin") return null;
  if (sameProductId(card.pack.product_id, bannerProductId)) return null;
  const key = storeCardKey("coin", card.pack);
  return (
    <HighlightedCoinBanner
      pack={card.pack}
      disabled={rowDisabled(key)}
      busyLabel={busyLabelFor(key)}
      onBuy={() => onBuy(card.pack, "coin")}
    />
  );
}

export { biffleIntroVisible };
