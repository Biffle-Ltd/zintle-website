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
import { type CoinStorePack, type SubscriptionPlan } from "./CoinStoreMobile";
import { compareCatalogPayPrice } from "../utils/coinStoreOffer";
import type { QuickRechargeCallContext } from "../utils/quickRecharge";
import type { CoinPurchaseSurface } from "../utils/pixelEvents";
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

export type QuickRechargePack = {
  id: number;
  coins: number;
  price: number;
  discountedPrice?: number;
  discountPercentage?: number;
  currencySymbol?: string;
  isBannerPack?: boolean;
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
  introCard?: StoreIntroCard | null;
  highlightedSubscriptionId?: string | null;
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
  introCard = null,
  highlightedSubscriptionId = null,
  timerPack,
  callContext = null,
  coinBalance = null,
  paymentInProgress = false,
  pendingPurchase = null,
}: QuickRechargePopupBiffleProps) => {
  const theme = useStoreTheme();
  const page = layout === "page";
  const balance = coinBalance ?? callContext?.walletBalance ?? null;

  const sheet = useMemo(() => {
    const listedWeeklies = highlightedPlanFirst(
      storeWeeklyPlans({
        isMember,
        featuredWeeklyPlan,
        basicWeeklyPlan,
        subscriptionPlans,
        bannerPlanId: freeTrial?.planId,
        keepSubscriptionId: highlightedSubscriptionId,
      }),
      highlightedSubscriptionId,
    );
    const byPrice = compareCatalogPayPrice;
    const seen = new Set<number>();
    const catalog: QuickRechargePack[] = [];
    for (const pack of timerPack ? [timerPack, ...packs] : packs) {
      if (seen.has(pack.id)) continue;
      seen.add(pack.id);
      catalog.push(pack);
    }
    const bannerPack = catalog.find((pack) => pack.isBannerPack) ?? null;
    const bannerProductId = bannerPack?.product_id;
    const rows = bannerPack
      ? catalog.filter((pack) => !pack.isBannerPack)
      : catalog;
    const exclusive = rows.filter((pack) => pack.is_micropack).sort(byPrice);
    const top = rows.filter((pack) => !pack.is_micropack).sort(byPrice);
    const preview =
      offerLimit == null ? exclusive : exclusive.slice(0, offerLimit);
    const weeklySplit = weeklyBannerPresentation({
      plans: listedWeeklies,
      highlightedId: highlightedSubscriptionId,
      coinBannerVisible:
        bannerPack != null || biffleIntroVisible(introCard, bannerProductId),
      isMember,
    });
    return {
      bannerPack,
      weeklyBanner: weeklySplit.banner
        ? weeklyPlanToStorePack(weeklySplit.banner)
        : null,
      weeklies: weeklySplit.rows,
      preview,
      top: offerLimit == null ? top : [],
    };
  }, [
    packs,
    isMember,
    subscriptionPlans,
    featuredWeeklyPlan,
    basicWeeklyPlan,
    freeTrial,
    introCard,
    highlightedSubscriptionId,
    timerPack,
    offerLimit,
  ]);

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
    if (sheet.bannerPack) {
      cards.push({ surface: "coin", pack: sheet.bannerPack });
    }
    if (sheet.weeklyBanner) {
      cards.push({ surface: "weekly", pack: sheet.weeklyBanner });
    }
    if (
      introCard?.kind === "coin" &&
      !sameProductId(introCard.pack.product_id, sheet.bannerPack?.product_id)
    ) {
      cards.push({ surface: "coin", pack: introCard.pack });
    }
    for (const plan of sheet.weeklies) {
      cards.push({ surface: "weekly", pack: { id: plan.id } });
    }
    for (const row of [...sheet.preview, ...sheet.top]) {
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

  const buy = (pack: QuickRechargePack, surface: StoreCardSurface) => {
    if (paymentInProgress) return;
    setBusyKey(storeCardKey(surface, pack));
    const tagged = { ...pack, purchaseSurface: surface };
    onPackSelect(tagged, indexOf(pack, surface));
    onContinue(tagged);
  };

  const bannerPack = sheet.bannerPack;
  const weeklyBanner = sheet.weeklyBanner;
  const bannerProductId = bannerPack?.product_id;
  const empty =
    bannerPack == null &&
    weeklyBanner == null &&
    !biffleIntroVisible(introCard, bannerProductId) &&
    sheet.weeklies.length === 0 &&
    sheet.preview.length === 0 &&
    sheet.top.length === 0;

  return (
    <div
      className={`flex min-h-0 w-full flex-col overflow-hidden ${
        page ? "h-dvh" : "h-full"
      } ${theme.page}`}
      role={page ? "main" : "dialog"}
      aria-label="Quick recharge"
    >
      {!page && (
        <div className="mx-auto mt-2 h-1 w-10 shrink-0 rounded-full bg-[#E5E7EB]" />
      )}

      <header
        className={`flex shrink-0 items-center justify-between gap-3 ${
          page ? "px-5 pt-4 pb-2" : "pb-1 pl-5 pr-14 pt-4"
        }`}
      >
        <h2
          className={`min-w-0 truncate text-[20px] leading-6 ${theme.heading}`}
        >
          Quick Recharge
        </h2>
        {balance != null && <BiffleBalanceLabel balance={balance} />}
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-4 pt-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {empty ? (
          <p className={`py-10 text-center text-sm ${theme.mutedText}`}>
            There are no coin packs available right now. Please try again later.
          </p>
        ) : (
          <div className="flex flex-col gap-6">
            {bannerPack && (
              <HighlightedCoinBanner
                pack={bannerPack}
                disabled={rowDisabled(storeCardKey("coin", bannerPack))}
                busyLabel={busyLabelFor(storeCardKey("coin", bannerPack))}
                onBuy={() => buy(bannerPack, "coin")}
              />
            )}

            {weeklyBanner && (
              <HighlightedCoinBanner
                mode="weekly"
                pack={weeklyBanner}
                disabled={rowDisabled(storeCardKey("weekly", weeklyBanner))}
                busyLabel={busyLabelFor(storeCardKey("weekly", weeklyBanner))}
                onBuy={() => buy(weeklyBanner, "weekly")}
              />
            )}

            <BiffleIntroSlot
              card={introCard}
              bannerProductId={bannerPack?.product_id}
              rowDisabled={rowDisabled}
              busyLabelFor={busyLabelFor}
              onBuy={buy}
            />

            {sheet.weeklies.length > 0 && (
              <section className="flex flex-col gap-3">
                <BiffleSectionTitle>Weekly Pack</BiffleSectionTitle>
                {sheet.weeklies.map((plan) => {
                  const pack = weeklyPlanToStorePack(plan);
                  const key = storeCardKey("weekly", pack);
                  return (
                    <BiffleStorePackRow
                      key={key}
                      pack={pack}
                      tone="weekly"
                      highlighted={isHighlightedSubscription(
                        plan,
                        highlightedSubscriptionId,
                      )}
                      disabled={rowDisabled(key)}
                      busyLabel={busyLabelFor(key)}
                      onBuy={() => buy(pack, "weekly")}
                    />
                  );
                })}
              </section>
            )}

            {sheet.preview.length > 0 && (
              <section className="flex flex-col gap-3">
                <BiffleSectionTitle>Exclusive offers</BiffleSectionTitle>
                {sheet.preview.map((pack) => {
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

            {sheet.top.length > 0 && (
              <section className="flex flex-col gap-3">
                <BiffleSectionTitle>Top Plans</BiffleSectionTitle>
                {sheet.top.map((pack) => {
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
            className={`pointer-events-none absolute inset-x-0 -top-8 h-8 bg-gradient-to-t to-transparent ${theme.footerFade}`}
          />
          <button
            type="button"
            onClick={onMorePlans}
            disabled={paymentInProgress}
            className={`inline-flex min-h-11 w-full items-center justify-center gap-1.5 text-[15px] font-semibold disabled:opacity-40 ${theme.rowText}`}
          >
            See More Plans
            <SeeMoreChevron />
          </button>
        </div>
      )}
    </div>
  );
};
