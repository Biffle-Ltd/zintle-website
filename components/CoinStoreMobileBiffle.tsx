import React, { useEffect, useMemo, useState } from "react";
import {
  BiffleBalanceLabel,
  BiffleIntroSlot,
  BiffleSectionTitle,
  BiffleStorePackRow,
  HighlightedCoinBanner,
  biffleIntroVisible,
} from "./BiffleStoreRows";
import { useStoreTheme } from "./storeTheme";
import {
  type CoinStorePack,
  type SubscriptionPlan,
} from "./CoinStoreMobile";
import { compareCatalogPayPrice } from "../utils/coinStoreOffer";
import {
  highlightedPlanFirst,
  isHighlightedSubscription,
  storeCardKey,
  storeWeeklyPlans,
  weeklyBannerPresentation,
  weeklyPlanToStorePack,
  type StoreCardSurface,
  type StorePendingPurchase,
} from "../utils/coinStoreVisiblePacks";
import {
  sameProductId,
  type StoreIntroCard,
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
  introCard?: StoreIntroCard | null;
  highlightedSubscriptionId?: string | null;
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
  introCard = null,
  highlightedSubscriptionId = null,
  paymentInProgress = false,
  coinBalance = null,
  onOpenCoinHistory,
  onBack,
  pendingPurchase = null,
}: CoinStoreMobileBiffleProps) => {
  const theme = useStoreTheme();
  const listedWeeklies = useMemo(
    () =>
      highlightedPlanFirst(
        storeWeeklyPlans({
          isMember,
          featuredWeeklyPlan,
          basicWeeklyPlan,
          subscriptionPlans,
          bannerPlanId: freeTrial?.planId,
          keepSubscriptionId: highlightedSubscriptionId,
        }),
        highlightedSubscriptionId,
      ),
    [
      isMember,
      featuredWeeklyPlan,
      basicWeeklyPlan,
      subscriptionPlans,
      freeTrial?.planId,
      highlightedSubscriptionId,
    ],
  );

  const offers = useMemo(() => {
    const byPrice = compareCatalogPayPrice;
    const seen = new Set<number>();
    const all: CoinStorePack[] = [];
    for (const pack of [timerPack, ...exclusiveDeals, ...topPlans]) {
      if (pack == null || seen.has(pack.id)) continue;
      seen.add(pack.id);
      all.push(pack);
    }
    const bannerPack = all.find((pack) => pack.isBannerPack) ?? null;
    const rows = bannerPack ? all.filter((pack) => !pack.isBannerPack) : all;
    return {
      bannerPack,
      exclusive: rows.filter((pack) => pack.is_micropack).sort(byPrice),
      top: rows.filter((pack) => !pack.is_micropack).sort(byPrice),
    };
  }, [timerPack, exclusiveDeals, topPlans]);

  const bannerPack = offers.bannerPack;
  const bannerProductId = bannerPack?.product_id;
  const weeklyBannerSplit = weeklyBannerPresentation({
    plans: listedWeeklies,
    highlightedId: highlightedSubscriptionId,
    coinBannerVisible:
      bannerPack != null || biffleIntroVisible(introCard, bannerProductId),
    isMember,
  });
  const weeklyBanner = weeklyBannerSplit.banner;
  const weeklyPlans = weeklyBannerSplit.rows;
  const weeklyBannerPack = weeklyBanner
    ? weeklyPlanToStorePack(weeklyBanner)
    : null;

  const [busyKey, setBusyKey] = useState<string | null>(null);
  useEffect(() => {
    if (!paymentInProgress) setBusyKey(null);
  }, [paymentInProgress]);

  const indexOf = (
    pack: { id: number; product_id?: string | null },
    surface: StoreCardSurface,
  ) => {
    const cards: Array<{
      surface: StoreCardSurface;
      pack: { id: number; product_id?: string | null };
    }> = [];
    if (offers.bannerPack) {
      cards.push({ surface: "coin", pack: offers.bannerPack });
    }
    if (weeklyBannerPack) {
      cards.push({ surface: "weekly", pack: weeklyBannerPack });
    }
    if (
      introCard?.kind === "coin" &&
      !sameProductId(introCard.pack.product_id, offers.bannerPack?.product_id)
    ) {
      cards.push({ surface: "coin", pack: introCard.pack });
    }
    for (const plan of weeklyPlans) {
      cards.push({ surface: "weekly", pack: { id: plan.id } });
    }
    for (const row of [...offers.exclusive, ...offers.top]) {
      cards.push({ surface: "coin", pack: row });
    }
    const key = storeCardKey(surface, pack);
    const found = cards.findIndex(
      (card) => storeCardKey(card.surface, card.pack) === key,
    );
    return found < 0 ? cards.length : found;
  };

  const pendingKey =
    paymentInProgress && pendingPurchase
      ? storeCardKey(
          pendingPurchase.surface ??
            (pendingPurchase.productId ? "coin" : "weekly"),
          {
            id: pendingPurchase.id,
            product_id: pendingPurchase.productId,
          },
        )
      : null;
  const activeKey = busyKey ?? pendingKey;
  const busyLabelFor = (key: string) =>
    paymentInProgress && activeKey === key ? "Loading" : null;
  const rowDisabled = (key: string) =>
    paymentInProgress && activeKey !== key;

  const buy = (pack: CoinStorePack, surface: StoreCardSurface) => {
    if (paymentInProgress) return;
    const key = storeCardKey(surface, pack);
    setBusyKey(key);
    const tagged = { ...pack, purchaseSurface: surface };
    onPackSelect(tagged, indexOf(pack, surface));
    onRecharge(tagged);
  };

  const hasRows =
    bannerPack != null ||
    weeklyBannerPack != null ||
    biffleIntroVisible(introCard, bannerProductId) ||
    weeklyPlans.length > 0 ||
    offers.exclusive.length > 0 ||
    offers.top.length > 0;

  return (
    <div
      className={`flex h-dvh flex-col overflow-hidden md:hidden ${theme.page}`}
    >
      <main className="flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain px-4 pt-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {onBack ? (
          <button
            type="button"
            onClick={onBack}
            disabled={paymentInProgress}
            className={`mb-1 flex h-11 w-11 shrink-0 items-center justify-center disabled:opacity-40 ${theme.rowText}`}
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
            className="mx-auto mb-4 flex w-fit max-w-full shrink-0 rounded-full disabled:opacity-100"
          >
            <BiffleBalanceLabel balance={coinBalance} size="large" />
          </button>
        ) : null}
        <div className="flex shrink-0 flex-col gap-6">
        {!hasRows && (
          <p className={`px-2 py-10 text-center text-sm ${theme.mutedText}`}>
            There are no coin packs available right now. Please try again later.
          </p>
        )}

        {bannerPack && (
          <HighlightedCoinBanner
            pack={bannerPack}
            disabled={rowDisabled(storeCardKey("coin", bannerPack))}
            busyLabel={busyLabelFor(storeCardKey("coin", bannerPack))}
            onBuy={() => buy(bannerPack, "coin")}
          />
        )}

        {weeklyBannerPack && (
          <HighlightedCoinBanner
            mode="weekly"
            pack={weeklyBannerPack}
            disabled={rowDisabled(storeCardKey("weekly", weeklyBannerPack))}
            busyLabel={busyLabelFor(storeCardKey("weekly", weeklyBannerPack))}
            onBuy={() => buy(weeklyBannerPack, "weekly")}
          />
        )}

        <BiffleIntroSlot
          card={introCard}
          bannerProductId={bannerPack?.product_id}
          rowDisabled={rowDisabled}
          busyLabelFor={busyLabelFor}
          onBuy={buy}
        />

        {weeklyPlans.length > 0 && (
          <section className="flex flex-col gap-3">
            <BiffleSectionTitle>Weekly Pack</BiffleSectionTitle>
            {weeklyPlans.map((plan) => {
              const pack = weeklyPlanToStorePack(plan);
              const key = storeCardKey("weekly", pack);
              const highlighted = isHighlightedSubscription(
                plan,
                highlightedSubscriptionId,
              );
              return (
                <BiffleStorePackRow
                  key={key}
                  pack={pack}
                  tone="weekly"
                  highlighted={highlighted}
                  disabled={rowDisabled(key)}
                  busyLabel={busyLabelFor(key)}
                  onBuy={() => buy(pack, "weekly")}
                />
              );
            })}
          </section>
        )}

        {offers.exclusive.length > 0 && (
          <section className="flex flex-col gap-3">
            <BiffleSectionTitle>Exclusive offers</BiffleSectionTitle>
            {offers.exclusive.map((pack) => {
              const key = storeCardKey("coin", pack);
              return (
                <BiffleStorePackRow
                  key={key}
                  pack={pack}
                  tone="exclusive"
                  disabled={rowDisabled(key)}
                  busyLabel={busyLabelFor(key)}
                  onBuy={() => buy(pack, "coin")}
                />
              );
            })}
          </section>
        )}

        {offers.top.length > 0 && (
          <section className="flex flex-col gap-3">
            <BiffleSectionTitle>Top Plans</BiffleSectionTitle>
            {offers.top.map((pack) => {
              const key = storeCardKey("coin", pack);
              return (
                <BiffleStorePackRow
                  key={key}
                  pack={pack}
                  tone="top"
                  disabled={rowDisabled(key)}
                  busyLabel={busyLabelFor(key)}
                  onBuy={() => buy(pack, "coin")}
                />
              );
            })}
          </section>
        )}
        </div>
      </main>
    </div>
  );
};
