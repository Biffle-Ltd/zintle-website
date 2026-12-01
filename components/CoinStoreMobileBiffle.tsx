import React, { useMemo } from "react";
import { BiffleCoinIcon } from "./BiffleCoinIcon";
import {
  BiffleSectionTitle,
  BiffleStorePackRow,
  formatBiffleBalance,
} from "./BiffleStoreRows";
import {
  TrialBanner,
  type CoinStorePack,
  type SubscriptionPlan,
} from "./CoinStoreMobile";
import {
  samePendingPurchase,
  weeklyPlanToStorePack,
  type StorePendingPurchase,
} from "../utils/coinStoreVisiblePacks";
import {
  freeTrialToStorePack,
  type VisibleFreeTrial,
} from "../utils/freeTrialOffer";

type CoinStoreMobileBiffleProps = {
  timerPack: CoinStorePack | null;
  exclusiveDeals: CoinStorePack[];
  topPlans: CoinStorePack[];
  selectedPackageId: number | null;
  onPackSelect: (pkg: CoinStorePack, index: number) => void;
  onRecharge: (pkg?: CoinStorePack) => void;
  isMember: boolean;
  featuredWeeklyPlan: SubscriptionPlan | null;
  basicWeeklyPlan: SubscriptionPlan | null;
  /** Every subscription-packs plan. Falls back to the two weekly slots. */
  subscriptionPlans?: SubscriptionPlan[] | null;
  freeTrial?: VisibleFreeTrial | null;
  paymentInProgress?: boolean;
  coinBalance?: number | null;
  onOpenCoinHistory?: (source: "coin_balance" | "help") => void;
  /** Set only after Quick Recharge opens this store. Direct visits stay headerless. */
  onBack?: () => void;
  pendingPurchase?: StorePendingPurchase | null;
};

export const CoinStoreMobileBiffle = ({
  timerPack,
  exclusiveDeals,
  topPlans,
  onPackSelect,
  onRecharge,
  isMember,
  featuredWeeklyPlan,
  basicWeeklyPlan,
  subscriptionPlans = null,
  freeTrial = null,
  paymentInProgress = false,
  coinBalance = null,
  onOpenCoinHistory,
  onBack,
  pendingPurchase = null,
}: CoinStoreMobileBiffleProps) => {
  const weeklyPlans = useMemo(() => {
    if (isMember) return [];
    const source =
      subscriptionPlans && subscriptionPlans.length > 0
        ? subscriptionPlans
        : [featuredWeeklyPlan, basicWeeklyPlan];
    const seen = new Set<number>();
    return source.flatMap((plan) => {
      if (plan == null || !Number.isFinite(Number(plan.price))) return [];
      if (seen.has(plan.id)) return [];
      seen.add(plan.id);
      return [plan];
    });
  }, [isMember, subscriptionPlans, featuredWeeklyPlan, basicWeeklyPlan]);

  const offers = useMemo(() => {
    const byPrice = (a: CoinStorePack, b: CoinStorePack) =>
      a.price - b.price || a.id - b.id;
    const seen = new Set<number>();
    const all: CoinStorePack[] = [];
    for (const pack of [timerPack, ...exclusiveDeals, ...topPlans]) {
      if (pack == null || seen.has(pack.id)) continue;
      seen.add(pack.id);
      all.push(pack);
    }
    return {
      exclusive: all.filter((pack) => pack.is_micropack).sort(byPrice),
      top: all.filter((pack) => !pack.is_micropack).sort(byPrice),
    };
  }, [timerPack, exclusiveDeals, topPlans]);

  const rows = useMemo(() => {
    const list: CoinStorePack[] = [];
    if (freeTrial) list.push(freeTrialToStorePack(freeTrial));
    for (const plan of weeklyPlans) list.push(weeklyPlanToStorePack(plan));
    list.push(...offers.exclusive, ...offers.top);
    return list;
  }, [freeTrial, weeklyPlans, offers]);

  const indexOf = (pack: { id: number; product_id?: string | null }) => {
    const productId = pack.product_id ?? "";
    const found = rows.findIndex(
      (row) => row.id === pack.id && (row.product_id ?? "") === productId,
    );
    return found < 0 ? 0 : found;
  };

  const busyLabelFor = (pack: { id: number; product_id?: string | null }) =>
    samePendingPurchase(pendingPurchase, pack) ? "Loading" : null;
  const rowDisabled = (pack: { id: number; product_id?: string | null }) =>
    paymentInProgress && !samePendingPurchase(pendingPurchase, pack);

  const buy = (pack: CoinStorePack) => {
    if (paymentInProgress) return;
    onPackSelect(pack, indexOf(pack));
    onRecharge(pack);
  };

  const hasRows =
    freeTrial != null ||
    weeklyPlans.length > 0 ||
    offers.exclusive.length > 0 ||
    offers.top.length > 0;

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-white md:hidden">
      <main className="flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain px-4 pt-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {onBack ? (
          <button
            type="button"
            onClick={onBack}
            disabled={paymentInProgress}
            className="mb-1 flex h-11 w-11 items-center justify-center text-[#1F2937] disabled:opacity-40"
            aria-label="Back to quick recharge"
          >
            <svg width="22" height="22" viewBox="0 0 22 22" fill="none" aria-hidden>
              <path
                d="M13.5 5.5L8 11l5.5 5.5"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </button>
        ) : null}
        {coinBalance != null ? (
          <button
            type="button"
            onClick={() => onOpenCoinHistory?.("coin_balance")}
            disabled={!onOpenCoinHistory || paymentInProgress}
            className="mx-auto mb-1 flex w-fit min-h-11 max-w-full shrink-0 items-center gap-1.5 text-[#1F2937] disabled:opacity-40"
            aria-label={`${formatBiffleBalance(coinBalance)} coins`}
          >
            <BiffleCoinIcon className="h-9 w-9 shrink-0" />
            <span className="truncate text-[28px] font-semibold leading-none">
              {formatBiffleBalance(coinBalance)}
            </span>
          </button>
        ) : null}
        <div className="flex flex-col gap-6">
        {!hasRows && (
          <p className="px-2 py-10 text-center text-sm text-[#6B7280]">
            There are no coin packs available right now. Please try again later.
          </p>
        )}

        {freeTrial && (
          <TrialBanner
            trial={freeTrial}
            disabled={rowDisabled({ id: freeTrial.planId })}
            busyLabel={busyLabelFor({ id: freeTrial.planId })}
            onBuy={() => buy(freeTrialToStorePack(freeTrial))}
          />
        )}

        {weeklyPlans.length > 0 && (
          <section className="flex flex-col gap-3">
            <BiffleSectionTitle>Weekly Pack</BiffleSectionTitle>
            {weeklyPlans.map((plan) => {
              const pack = weeklyPlanToStorePack(plan);
              return (
                <BiffleStorePackRow
                  key={plan.id}
                  pack={pack}
                  tone="weekly"
                  disabled={rowDisabled(pack)}
                  busyLabel={busyLabelFor(pack)}
                  onBuy={() => buy(pack)}
                />
              );
            })}
          </section>
        )}

        {offers.exclusive.length > 0 && (
          <section className="flex flex-col gap-3">
            <BiffleSectionTitle>Exclusive offers</BiffleSectionTitle>
            {offers.exclusive.map((pack) => (
              <BiffleStorePackRow
                key={pack.id}
                pack={pack}
                tone="exclusive"
                disabled={rowDisabled(pack)}
                busyLabel={busyLabelFor(pack)}
                onBuy={() => buy(pack)}
              />
            ))}
          </section>
        )}

        {offers.top.length > 0 && (
          <section className="flex flex-col gap-3">
            <BiffleSectionTitle>Top Plans</BiffleSectionTitle>
            {offers.top.map((pack) => (
              <BiffleStorePackRow
                key={pack.id}
                pack={pack}
                tone="top"
                disabled={rowDisabled(pack)}
                busyLabel={busyLabelFor(pack)}
                onBuy={() => buy(pack)}
              />
            ))}
          </section>
        )}
        </div>
      </main>
    </div>
  );
};
