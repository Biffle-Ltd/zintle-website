import React, { useMemo } from "react";
import {
  BiffleBalanceLabel,
  BiffleSectionTitle,
  BiffleStorePackRow,
} from "./BiffleStoreRows";
import {
  TrialBanner,
  type CoinStorePack,
  type SubscriptionPlan,
} from "./CoinStoreMobile";
import type { QuickRechargeCallContext } from "../utils/quickRecharge";
import type { CoinPurchaseSurface } from "../utils/pixelEvents";
import {
  samePendingPurchase,
  weeklyPlanToStorePack,
  type StorePendingPurchase,
} from "../utils/coinStoreVisiblePacks";
import {
  freeTrialToStorePack,
  type VisibleFreeTrial,
} from "../utils/freeTrialOffer";

export type QuickRechargePack = {
  id: number;
  coins: number;
  price: number;
  tag?: string;
  highlight?: boolean;
  name?: string;
  is_micropack?: boolean;
  bonus_coins?: number;
  bonus?: number;
  product_id?: string;
};

type QuickRechargePopupBiffleProps = {
  packs: QuickRechargePack[];
  selectedPackageId: number | null;
  onPackSelect: (pkg: QuickRechargePack, index: number) => void;
  onContinue: (pkg?: QuickRechargePack) => void;
  isMember: boolean;
  featuredWeeklyPlan: SubscriptionPlan | null;
  basicWeeklyPlan: SubscriptionPlan | null;
  /** Every subscription-packs plan. Falls back to the two weekly slots. */
  subscriptionPlans?: SubscriptionPlan[] | null;
  freeTrial?: VisibleFreeTrial | null;
  timerPack: CoinStorePack | null;
  callContext?: QuickRechargeCallContext | null;
  surface?: CoinPurchaseSurface | null;
  /** Kept so existing callers still compile. The sheet title is fixed. */
  headerPack?: { coins: number; price: number } | null;
  coinBalance?: number | null;
  paymentInProgress?: boolean;
  pendingPurchase?: StorePendingPurchase | null;
  onMorePlans?: () => void;
  /** Exclusive rows before See More Plans. Null shows every pack. */
  offerLimit?: number | null;
  /** `page` fills the webview. `sheet` is the in-call card. */
  layout?: "page" | "sheet";
};

const EXCLUSIVE_PREVIEW = 3;

function SeeMoreChevron() {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden>
      <path
        d="M4 5.5L7.5 9 4 12.5"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M9 5.5L12.5 9 9 12.5"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export const QuickRechargePopupBiffle = ({
  packs,
  onPackSelect,
  onContinue,
  onMorePlans,
  offerLimit = EXCLUSIVE_PREVIEW,
  layout = "sheet",
  isMember,
  featuredWeeklyPlan,
  basicWeeklyPlan,
  subscriptionPlans = null,
  freeTrial = null,
  timerPack,
  callContext = null,
  coinBalance = null,
  paymentInProgress = false,
  pendingPurchase = null,
}: QuickRechargePopupBiffleProps) => {
  const page = layout === "page";
  const balance = coinBalance ?? callContext?.walletBalance ?? null;

  const sheet = useMemo(() => {
    const source =
      subscriptionPlans && subscriptionPlans.length > 0
        ? subscriptionPlans
        : [featuredWeeklyPlan, basicWeeklyPlan];
    const seenWeekly = new Set<number>();
    const weeklies = isMember
      ? []
      : source.flatMap((plan) => {
          if (plan == null || !Number.isFinite(Number(plan.price))) return [];
          if (seenWeekly.has(plan.id)) return [];
          seenWeekly.add(plan.id);
          return [plan];
        });
    const byPrice = (a: QuickRechargePack, b: QuickRechargePack) =>
      a.price - b.price || a.id - b.id;
    const seen = new Set<number>();
    const catalog: QuickRechargePack[] = [];
    for (const pack of timerPack ? [timerPack, ...packs] : packs) {
      if (seen.has(pack.id)) continue;
      seen.add(pack.id);
      catalog.push(pack);
    }
    const exclusive = catalog
      .filter((pack) => pack.is_micropack)
      .sort(byPrice);
    const top = catalog.filter((pack) => !pack.is_micropack).sort(byPrice);
    const preview =
      offerLimit == null ? exclusive : exclusive.slice(0, offerLimit);
    const ordered: QuickRechargePack[] = [
      ...(freeTrial ? [freeTrialToStorePack(freeTrial)] : []),
      ...weeklies.map(weeklyPlanToStorePack),
      ...exclusive,
      ...top,
    ];
    return {
      weeklies,
      preview,
      top: offerLimit == null ? top : [],
      ordered,
    };
  }, [
    packs,
    isMember,
    subscriptionPlans,
    featuredWeeklyPlan,
    basicWeeklyPlan,
    freeTrial,
    timerPack,
    offerLimit,
  ]);

  const indexOf = (pack: { id: number; product_id?: string | null }) => {
    const productId = pack.product_id ?? "";
    const found = sheet.ordered.findIndex(
      (row) => row.id === pack.id && (row.product_id ?? "") === productId,
    );
    return found < 0 ? 0 : found;
  };

  const busyLabelFor = (pack: { id: number; product_id?: string | null }) =>
    samePendingPurchase(pendingPurchase, pack) ? "Loading" : null;
  const rowDisabled = (pack: { id: number; product_id?: string | null }) =>
    paymentInProgress && !samePendingPurchase(pendingPurchase, pack);

  const buy = (pack: QuickRechargePack) => {
    if (paymentInProgress) return;
    onPackSelect(pack, indexOf(pack));
    onContinue(pack);
  };

  const empty =
    !freeTrial &&
    sheet.weeklies.length === 0 &&
    sheet.preview.length === 0 &&
    sheet.top.length === 0;

  return (
    <div
      className={
        page
          ? "flex h-dvh min-h-0 w-full flex-col overflow-hidden bg-white"
          : "flex h-full min-h-0 w-full flex-col overflow-hidden bg-white"
      }
      role={page ? "main" : "dialog"}
      aria-label="Quick recharge"
    >
      {!page && (
        <div className="mx-auto mt-2 h-1 w-10 shrink-0 rounded-full bg-[#E5E7EB]" />
      )}

      <header
        className={`flex shrink-0 items-center justify-between gap-3 ${
          page ? "px-5 pt-[55px] pb-2" : "pb-1 pl-5 pr-14 pt-4"
        }`}
      >
        <h2 className="min-w-0 text-[20px] font-semibold leading-6 text-[#111827]">
          Quick Recharge
        </h2>
        {balance != null && <BiffleBalanceLabel balance={balance} />}
      </header>

      <div className="flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto overscroll-contain px-5 pb-4 pt-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {empty ? (
          <p className="py-10 text-center text-sm text-[#6B7280]">
            There are no coin packs available right now. Please try again later.
          </p>
        ) : (
          <>
            {freeTrial && (
              <TrialBanner
                trial={freeTrial}
                disabled={rowDisabled({ id: freeTrial.planId })}
                busyLabel={busyLabelFor({ id: freeTrial.planId })}
                onBuy={() => buy(freeTrialToStorePack(freeTrial))}
              />
            )}

            {sheet.weeklies.length > 0 && (
              <section className="flex flex-col gap-3">
                <BiffleSectionTitle>Weekly Pack</BiffleSectionTitle>
                {sheet.weeklies.map((plan) => {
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

            {sheet.preview.length > 0 && (
              <section className="flex flex-col gap-3">
                <BiffleSectionTitle>Exclusive offers</BiffleSectionTitle>
                {sheet.preview.map((pack) => (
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

            {sheet.top.length > 0 && (
              <section className="flex flex-col gap-3">
                <BiffleSectionTitle>Top Plans</BiffleSectionTitle>
                {sheet.top.map((pack) => (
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
          </>
        )}
      </div>

      {onMorePlans != null && (
        <div
          className={`relative shrink-0 px-5 pt-2 ${
            page ? "pb-[max(1rem,env(safe-area-inset-bottom))]" : "pb-5"
          }`}
        >
          <div
            aria-hidden
            className="pointer-events-none absolute inset-x-0 -top-8 h-8 bg-gradient-to-t from-white to-transparent"
          />
          <button
            type="button"
            onClick={onMorePlans}
            disabled={paymentInProgress}
            className="inline-flex min-h-11 w-full items-center justify-center gap-1.5 text-[15px] font-semibold text-[#1F2937] disabled:opacity-40"
          >
            See More Plans
            <SeeMoreChevron />
          </button>
        </div>
      )}
    </div>
  );
};
