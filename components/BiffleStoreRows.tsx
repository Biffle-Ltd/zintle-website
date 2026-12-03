import React from "react";
import { catalogPriceDisplay, formatCatalogNumber } from "../utils/coinStoreOffer";
import { BiffleCoinIcon } from "./BiffleCoinIcon";
import type { CoinStorePack } from "./CoinStoreMobile";
import { PressableCard } from "./PressableCard";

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

/** Percent as the server sent it. 10 stays 10. 10.91 stays 10.91. */
export function formatBifflePercent(percent: number): string {
  return formatCatalogNumber(percent);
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

export function BiffleStorePackRow({
  pack,
  tone,
  disabled,
  busyLabel = null,
  onBuy,
}: {
  pack: Pick<
    CoinStorePack,
    "coins" | "price" | "discountedPrice" | "discountPercentage" | "currencySymbol"
  >;
  tone: BifflePackTone;
  disabled: boolean;
  busyLabel?: string | null;
  onBuy: () => void;
}) {
  const price = catalogPriceDisplay(pack);
  return (
    <PressableCard
      onClick={onBuy}
      disabled={disabled}
      busyLabel={busyLabel}
      className={`flex min-h-16 w-full items-center justify-between gap-2 rounded-2xl px-4 py-2 text-left ${ROW_BG[tone]}`}
    >
      <span className="flex min-w-0 flex-1 items-center gap-2 text-[20px] font-bold leading-none text-[#1F2937]">
        <BiffleCoinIcon className="h-7 w-7 shrink-0" />
        <span className="truncate">{formatBiffleCoins(pack.coins)}</span>
      </span>
      <span className="flex max-w-[70%] shrink-0 flex-wrap items-center justify-end gap-x-1.5 gap-y-1">
        {price.percent != null ? (
          <span className="inline-flex h-6 items-center whitespace-nowrap rounded-full bg-[#FEE2E2] px-1.5 text-[11px] font-semibold tabular-nums leading-none text-[#B91C1C]">
            {formatBifflePercent(price.percent)}%
            <span className="sr-only"> off</span>
          </span>
        ) : null}
        {price.struck != null ? (
          <span className="whitespace-nowrap text-[12px] font-medium tabular-nums leading-none text-[#6B7280] line-through">
            <span className="sr-only">was </span>
            {formatBiffleAmount(price.struck, price.symbol)}
          </span>
        ) : null}
        <span
          className={`inline-flex h-8 min-w-[4.5rem] items-center justify-center whitespace-nowrap rounded-full px-3.5 text-[14px] font-semibold tabular-nums ${PILL[tone]}`}
        >
          {formatBiffleAmount(price.main, price.symbol)}
        </span>
      </span>
    </PressableCard>
  );
}
