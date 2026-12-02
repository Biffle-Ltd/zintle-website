import React from "react";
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
  pack: Pick<CoinStorePack, "coins" | "price">;
  tone: BifflePackTone;
  disabled: boolean;
  busyLabel?: string | null;
  onBuy: () => void;
}) {
  return (
    <PressableCard
      onClick={onBuy}
      disabled={disabled}
      busyLabel={busyLabel}
      className={`flex h-16 w-full items-center justify-between rounded-2xl px-4 text-left ${ROW_BG[tone]}`}
    >
      <span className="flex min-w-0 items-center gap-2 text-[20px] font-bold leading-none text-[#1F2937]">
        <BiffleCoinIcon className="h-7 w-7 shrink-0" />
        <span className="truncate">{formatBiffleCoins(pack.coins)}</span>
      </span>
      <span
        className={`ml-3 inline-flex h-8 min-w-[4.5rem] shrink-0 items-center justify-center whitespace-nowrap rounded-full px-3.5 text-[14px] font-semibold tabular-nums ${PILL[tone]}`}
      >
        {formatBiffleRupee(pack.price)}
      </span>
    </PressableCard>
  );
}
