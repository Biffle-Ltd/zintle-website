import React, { useEffect, useMemo, useState } from "react";
import {
  catalogPriceDisplay,
  comparePackPrice,
  formatDiscountBadge,
  packCardFigures,
  splitCoinStoreOffers,
  TIMER_COIN_FALLBACK_PRODUCT_ID,
  TIMER_COIN_PRODUCT_ID,
} from "../utils/coinStoreOffer";
import {
  comparePlanPrice,
  highlightedPlanFirst,
  isHighlightedSubscription,
  storeWeeklyPlans,
  uniqueWeeklyPlans,
  weeklyPlanToStorePack,
} from "../utils/coinStoreVisiblePacks";
import {
  freeTrialThenLabel,
  freeTrialToStorePack,
  type StoreIntroCard,
  type VisibleFreeTrial,
} from "../utils/freeTrialOffer";
import {
  BIFFLE_INTRO_COIN_LEFT_SRC,
  BIFFLE_INTRO_COIN_RIGHT_SRC,
  ZINTLE_BALANCE_COIN_SRC,
  ZINTLE_TRIAL_BANNER_SRC,
} from "../utils/coinStoreAssets";
import { PressableCard } from "./PressableCard";
import { StoreTopGlow } from "./StoreTopGlow";

export { TIMER_COIN_FALLBACK_PRODUCT_ID, TIMER_COIN_PRODUCT_ID };

const TIMER_COIN_PRODUCT_IDS = [
  TIMER_COIN_PRODUCT_ID,
  TIMER_COIN_FALLBACK_PRODUCT_ID,
] as const;

const STORE_FONT = '"Instrument Sans", ui-sans-serif, system-ui, sans-serif';

export function resolveTimerPack(packs: CoinStorePack[]): CoinStorePack | null {
  for (const productId of TIMER_COIN_PRODUCT_IDS) {
    const pack = packs.find((p) => p.product_id === productId);
    if (pack) return pack;
  }
  return null;
}

export type CoinStorePack = {
  id: number;
  coins: number;
  price: number;
  /** Server sale price. The row shows it only when this is greater than 0. */
  discountedPrice?: number;
  /** Server percent off. Shown as sent. Not derived from the two prices. */
  discountPercentage?: number;
  /** Prefix for both the list price and the sale price. */
  currencySymbol?: string;
  bonus_coins?: number;
  bonus?: number;
  /** Paid coins when the catalog separates them from `coins`. */
  base_coins?: number;
  /** Coins the buyer receives. Shown as the card's main number. */
  total_coins?: number;
  /** Backend bonus percent. Displayed as sent. */
  bonus_percent?: number;
  product_id?: string;
  /** Set on the tapped card so a shared numeric id still buys that card. */
  purchaseSurface?: "trial" | "weekly" | "coin";
  /** The pack named by `highlighted_product_id`. Shown in the top banner. */
  isBannerPack?: boolean;
  name?: string;
  icon_url?: string | null;
  is_micropack?: boolean;
  color?: string;
  tag?: string;
  highlight?: boolean;
};

export type SubscriptionPlan = {
  id: number;
  plan_name: string;
  plan_description?: string;
  price: number;
  plan_duration: number;
  coin_value?: number;
  subscription_id?: string;
};

function formatRupee(amount: number): string {
  const n = Number(amount);
  if (!Number.isFinite(n)) return "₹0";
  return Number.isInteger(n) ? `₹${n}` : `₹${n.toFixed(2)}`;
}

function rupeeBody(amount: number): string {
  const n = Number(amount);
  if (!Number.isFinite(n)) return "0";
  return Number.isInteger(n) ? String(n) : n.toFixed(2);
}

function formatCoins(n: number): string {
  const v = Number(n);
  if (!Number.isFinite(v)) return "0";
  if (Number.isInteger(v)) return String(v);
  const cents = Math.round(v * 100) / 100;
  return Number.isInteger(cents) ? String(cents) : String(cents);
}

function formatBalance(balance: number): string {
  if (!Number.isFinite(balance)) return "0";
  return Number.isInteger(balance) ? String(balance) : String(Math.round(balance));
}

type CoinStoreMobileProps = {
  timerPack: CoinStorePack | null;
  exclusiveDeals: CoinStorePack[];
  topPlans: CoinStorePack[];
  selectedPackageId: number | null;
  onPackSelect: (pkg: CoinStorePack, index: number) => void;
  onRecharge: (pkg?: CoinStorePack) => void;
  isMember: boolean;
  featuredWeeklyPlan: SubscriptionPlan | null;
  basicWeeklyPlan: SubscriptionPlan | null;
  freeTrial?: VisibleFreeTrial | null;
  introCard?: StoreIntroCard | null;
  highlightedSubscriptionId?: string | null;
  /** Every subscription-packs plan. The two weekly slots are the fallback. */
  subscriptionPlans?: SubscriptionPlan[] | null;
  paymentInProgress?: boolean;
  /** Wallet balance, shown under the heading. */
  coinBalance?: number | null;
  /** Balance and Help both open coin history for now. */
  onOpenCoinHistory?: (source: "coin_balance" | "help") => void;
  /** The card that is waiting on UPI or checkout. Others stay dimmed. */
  pendingPurchase?: { id: number } | null;
};

type PackTone = "starter" | "highlight" | "plain";

function msUntilNextMidnight(now: number): number {
  const end = new Date(now);
  end.setHours(24, 0, 0, 0);
  return Math.max(0, end.getTime() - now);
}

/** Time left in the local day. The label only changes each minute. */
export function useDayCountdown(): { hours: string; minutes: string } {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    let timer = 0;
    const tick = () => {
      window.clearTimeout(timer);
      const next = Date.now();
      setNow(next);
      const msIntoMinute = next % 60_000;
      timer = window.setTimeout(tick, Math.max(250, 60_000 - msIntoMinute));
    };
    tick();
    const onVisible = () => {
      if (document.visibilityState === "visible") tick();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);

  const total = Math.floor(msUntilNextMidnight(now) / 1000);
  const pad = (n: number) => String(n).padStart(2, "0");
  return {
    hours: pad(Math.floor(total / 3600)),
    minutes: pad(Math.floor((total % 3600) / 60)),
  };
}

function BalanceChevron() {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 20 20"
      fill="none"
      aria-hidden
      className="h-5 w-5 shrink-0"
    >
      <path
        d="M7.5 5L12.5 10L7.5 15"
        stroke="white"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function HelpMark() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 18 18"
      fill="none"
      aria-hidden
      className="h-[18px] w-[18px] shrink-0"
    >
      <path
        d="M9 12V12.0075M9 9.74982C9.33731 9.75084 9.66512 9.63813 9.93049 9.4299C10.1959 9.22166 10.3833 8.93007 10.4625 8.60219C10.5418 8.27432 10.5082 7.9293 10.3672 7.62287C10.2262 7.31643 9.98605 7.06646 9.6855 6.91332C9.38713 6.76048 9.04583 6.71309 8.71711 6.77886C8.38839 6.84463 8.09159 7.0197 7.875 7.27557M9.60158 1.62383L13.7828 3.41558C14.1428 3.57008 14.4301 3.85733 14.5853 4.21808L16.3763 8.39858C16.5413 8.78258 16.5413 9.21758 16.3763 9.60158L14.5846 13.7828C14.4301 14.1428 14.1428 14.4301 13.7821 14.5853L9.60158 16.3763C9.21758 16.5413 8.78258 16.5413 8.39858 16.3763L4.21733 14.5846C3.85666 14.4301 3.56929 14.1427 3.41483 13.7821L1.62383 9.60158C1.54237 9.4115 1.50037 9.20687 1.50037 9.00008C1.50037 8.79328 1.54237 8.58865 1.62383 8.39858L3.41558 4.21733C3.57008 3.85733 3.85733 3.57008 4.21808 3.41483L8.39858 1.62383C8.58865 1.54237 8.79328 1.50037 9.00008 1.50037C9.20687 1.50037 9.4115 1.54237 9.60158 1.62383Z"
        stroke="white"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function FigmaCoin({ className }: { className?: string }) {
  return (
    <img
      src={ZINTLE_BALANCE_COIN_SRC}
      alt=""
      width={96}
      height={96}
      decoding="async"
      fetchPriority="high"
      draggable={false}
      className={className}
    />
  );
}

function PackRow({
  pack,
  tone,
  disabled,
  busyLabel = null,
  showOffer = true,
  highlighted = false,
  onBuy,
}: {
  pack: CoinStorePack;
  tone: PackTone;
  disabled: boolean;
  busyLabel?: string | null;
  showOffer?: boolean;
  highlighted?: boolean;
  onBuy: () => void;
}) {
  const figures = showOffer
    ? packCardFigures(pack)
    : { coins: pack.coins, free: 0, percent: null };
  const bonus = figures.free;
  const percent = figures.percent;
  const starter = tone === "starter";
  const featured = starter || tone === "highlight";

  return (
    <PressableCard
      onClick={onBuy}
      disabled={disabled}
      busyLabel={busyLabel}
      className={`flex w-full items-center justify-between px-3 pb-3 pt-2 text-left ${
        featured
          ? "h-[73px] rounded-[16px]"
          : "h-[69px] rounded-[10px]"
      }${highlighted ? " ring-2 ring-white" : ""} ${
        starter
          ? "bg-[rgba(94,216,106,0.12)]"
          : tone === "highlight"
            ? "bg-[rgba(255,112,0,0.11)]"
            : "bg-[rgba(10,37,72,0.3)]"
      }`}
    >
      <span className={`flex min-w-0 flex-col ${featured ? "gap-2" : "gap-1"}`}>
        {percent != null && (
          <span
            className={`inline-flex h-[21px] w-fit items-center rounded-[3px] px-1.5 text-[10px] font-medium leading-[1.15] ${
              starter
                ? "bg-[#00201A] text-[#5ED86A]"
                : "bg-[#191700] text-[#E6A433]"
            }`}
          >
            {percent}% bonus
          </span>
        )}
        <span className={`flex min-w-0 items-center ${featured ? "gap-[7px]" : "gap-[5px]"}`}>
          <span className="flex shrink-0 items-center gap-0.5">
            <FigmaCoin className="h-6 w-6 shrink-0" />
            <span className="whitespace-nowrap text-[16px] font-semibold leading-5 text-white">
              {formatCoins(figures.coins)}
            </span>
          </span>
          {bonus > 0 && (
            <span
              className={`truncate font-normal leading-[1.15] text-[#E6A433] ${
                featured ? "text-[10.2px]" : "text-[10px]"
              }`}
            >
              +{formatCoins(bonus)} Free coins
            </span>
          )}
        </span>
      </span>
      <span
        className={`ml-3 inline-flex h-7 min-w-[63px] shrink-0 items-center justify-center whitespace-nowrap rounded-full px-4 text-[14px] font-semibold leading-[1.15] text-black ${
          starter ? "bg-[#5ED86A]" : "bg-[#FEFFFF]"
        }`}
      >
        {formatRupee(pack.price)}
      </span>
    </PressableCard>
  );
}

function IntroThenLine({ trial }: { trial: VisibleFreeTrial }) {
  const price =
    trial.recurringPrice != null ? rupeeBody(trial.recurringPrice) : null;
  const unit =
    trial.planDuration === 7
      ? "week"
      : trial.planDuration === 30 || trial.planDuration === 31
        ? "month"
        : null;
  const after =
    trial.freePlanDuration > 0
      ? ` after ${trial.freePlanDuration} ${trial.freePlanDuration === 1 ? "day" : "days"}`
      : "";
  return (
    <span className="whitespace-nowrap text-[12px] font-medium leading-none">
      {price && unit ? (
        <>
          Then ₹<span className="font-bold">{price}</span>
          {` per ${unit}${after}`}
        </>
      ) : (
        introThenCopy(trial)
      )}
    </span>
  );
}

function introThenCopy(trial: VisibleFreeTrial): string {
  const price =
    trial.recurringPrice != null ? formatRupee(trial.recurringPrice) : null;
  const unit =
    trial.planDuration === 7
      ? "week"
      : trial.planDuration === 30 || trial.planDuration === 31
        ? "month"
        : null;
  const after =
    trial.freePlanDuration > 0
      ? ` after ${trial.freePlanDuration} ${trial.freePlanDuration === 1 ? "day" : "days"}`
      : "";
  if (price && unit) return `Then ${price} per ${unit}${after}`;
  return freeTrialThenLabel(trial);
}

export function TrialBanner({
  trial,
  disabled,
  busyLabel = null,
  onBuy,
}: {
  trial: VisibleFreeTrial;
  disabled: boolean;
  busyLabel?: string | null;
  onBuy: () => void;
}) {
  const clock = useDayCountdown();
  const coins = trial.trialCoins;
  const price = formatRupee(trial.trialAmount);
  // Intro offers sell the first period at intro_price. The headline names
  // that weekly pack and strikes the regular price beside the deal price.
  const intro = trial.introPrice != null;
  const packLabel = intro || trial.pricedPlan ? "Weekly Pack" : "Trial Pack";
  const titleStart =
    coins != null && coins > 0
      ? `${packLabel} - ${formatCoins(coins)} Coins for `
      : `${packLabel} for `;
  const countdown = `${clock.hours} H : ${clock.minutes} M`;

  if (intro) {
    const deal = rupeeBody(trial.trialAmount);
    const struck =
      trial.compareAtPrice != null ? formatRupee(trial.compareAtPrice) : null;
    return (
      <PressableCard
        onClick={onBuy}
        disabled={disabled}
        busyLabel={busyLabel}
        className="relative flex h-[81px] w-full shrink-0 items-center justify-center overflow-hidden rounded-[10px] bg-[linear-gradient(168.54deg,#CB03D7_29.75%,#FF9137_80.259%)] font-figtree text-white"
      >
        <img
          src={BIFFLE_INTRO_COIN_LEFT_SRC}
          alt=""
          width={78}
          height={79}
          draggable={false}
          className="pointer-events-none absolute bottom-0 left-0 h-[79px] w-[78px]"
        />
        <img
          src={BIFFLE_INTRO_COIN_RIGHT_SRC}
          alt=""
          width={78}
          height={81}
          draggable={false}
          className="pointer-events-none absolute right-0 top-0 h-[81px] w-[78px]"
        />
        <span className="relative z-[1] flex flex-col items-center gap-[9px]">
          <span className="flex flex-col items-center gap-1">
            <span className="whitespace-nowrap text-[16px] font-semibold leading-none">
              {coins != null && coins > 0 ? (
                <>
                  Weekly Pack -{" "}
                  <span className="font-extrabold">{formatCoins(coins)}</span>
                  {" Coins for ₹"}
                </>
              ) : (
                "Weekly Pack for ₹"
              )}
              <span className="font-extrabold">{deal}</span>
              {struck != null && (
                <span className="ml-1 text-[11px] font-normal line-through decoration-1">
                  {" "}
                  {struck}
                </span>
              )}
            </span>
            <IntroThenLine trial={trial} />
          </span>
          <span className="inline-flex items-center rounded-full bg-[#1A1208]/55 px-2.5 py-1 text-[11px] font-semibold leading-none tracking-wide text-white">
            {countdown}
          </span>
        </span>
      </PressableCard>
    );
  }

  return (
    <PressableCard
      onClick={onBuy}
      disabled={disabled}
      busyLabel={busyLabel}
      className="flex aspect-[686/162] w-full shrink-0 flex-col items-center justify-center rounded-[16px] bg-[linear-gradient(101.45deg,#F4486E_2.28%,#FF7000_94.35%)] px-6 py-1.5 text-center text-white"
    >
      <img
        src={ZINTLE_TRIAL_BANNER_SRC}
        alt=""
        width={686}
        height={162}
        decoding="async"
        fetchPriority="high"
        draggable={false}
        className="pointer-events-none absolute inset-0 h-full w-full rounded-[16px] object-cover"
      />
      <span className="relative z-[1] mx-auto block text-balance text-[16px] font-semibold leading-5">
        {titleStart}
        {price}
        {trial.compareAtPrice != null && (
          <span className="line-through decoration-2 opacity-80">
            {" "}
            {formatRupee(trial.compareAtPrice)}
          </span>
        )}
      </span>
      <span className="relative z-[1] mt-1 block text-[12px] font-normal leading-[15px]">
        {intro || trial.compareAtPrice != null || trial.pricedPlan
          ? freeTrialThenLabel(trial)
          : "A small token to get you started"}
      </span>
      <span className="relative z-[1] mt-1.5 inline-flex items-center rounded-full bg-[#1A1208]/55 px-2.5 py-1 text-[11px] font-semibold leading-none tracking-wide text-white">
        {clock.hours} H : {clock.minutes} M
      </span>
    </PressableCard>
  );
}

export function SequencedIntroCard({
  card,
  disabled,
  busyLabel = null,
  onBuy,
}: {
  card: StoreIntroCard;
  disabled: boolean;
  busyLabel?: string | null;
  onBuy: (pack: CoinStorePack) => void;
}) {
  const clock = useDayCountdown();
  const countdown = `${clock.hours} H : ${clock.minutes} M`;
  if (card.kind === "coin") {
    const price = catalogPriceDisplay(card.pack);
    const badge =
      price.percent != null ? formatDiscountBadge(price.percent) : null;
    return (
      <PressableCard
        onClick={() => onBuy({ ...card.pack, purchaseSurface: "coin" })}
        disabled={disabled}
        busyLabel={busyLabel}
        className="relative flex min-h-[96px] w-full shrink-0 flex-col items-center justify-center gap-1.5 overflow-hidden rounded-[10px] bg-[linear-gradient(168.54deg,#CB03D7_29.75%,#FF9137_80.259%)] px-6 py-3 text-center font-figtree text-white"
      >
        <span className="text-[15px] font-semibold leading-none">Exclusive Offer</span>
        <span className="text-[16px] font-semibold leading-none">
          <span className="font-extrabold">{formatCoins(card.pack.coins)}</span>
          {" Coins for "}
          <span className="font-extrabold">
            {price.symbol}
            {formatCoins(price.main)}
          </span>
          {price.struck != null ? (
            <span className="ml-1 text-[12px] font-medium line-through decoration-2">
              <span className="sr-only">was </span>
              {price.symbol}
              {formatCoins(price.struck)}
            </span>
          ) : null}
        </span>
        <span className="flex max-w-full flex-nowrap items-center justify-center gap-1">
          {badge ? (
            <span className="inline-flex shrink-0 items-center whitespace-nowrap rounded-full bg-[#FFE08A] px-2.5 py-1 text-[14px] font-extrabold leading-none text-[#7A2E00]">
              {badge} off
            </span>
          ) : null}
          <span className="inline-flex shrink-0 items-center whitespace-nowrap rounded-full bg-[#1A1208]/55 px-2.5 py-1 text-[12px] font-semibold leading-none tracking-wide">
            {countdown}
          </span>
        </span>
      </PressableCard>
    );
  }
  const pack = weeklyPlanToStorePack(card.plan);
  return (
    <PressableCard
      onClick={() => onBuy({ ...pack, purchaseSurface: "weekly" })}
      disabled={disabled}
      busyLabel={busyLabel}
      className="relative flex min-h-[96px] w-full shrink-0 flex-col items-center justify-center gap-1.5 overflow-hidden rounded-[10px] bg-[linear-gradient(168.54deg,#CB03D7_29.75%,#FF9137_80.259%)] px-6 py-3 text-center font-figtree text-white"
    >
      <span className="text-[15px] font-semibold leading-none">Weekly plan</span>
      <span className="text-[16px] font-semibold leading-none">
        <span className="font-extrabold">{formatCoins(pack.coins)}</span>
        {" Coins for "}
        <span className="font-extrabold">{formatRupee(pack.price)}</span>
      </span>
      <span className="inline-flex items-center rounded-full bg-[#1A1208]/55 px-2.5 py-1 text-[11px] font-semibold leading-none tracking-wide">
        {countdown}
      </span>
    </PressableCard>
  );
}

export function getCoinPackStoreIndex(
  packId: number,
  timerPack: CoinStorePack | null,
  exclusiveDeals: CoinStorePack[],
  topPlans: CoinStorePack[],
): number {
  let index = 0;
  if (timerPack) {
    if (timerPack.id === packId) return index;
    index += 1;
  }
  for (const pack of exclusiveDeals) {
    if (pack.id === packId) return index;
    index += 1;
  }
  for (const pack of topPlans) {
    if (pack.id === packId) return index;
    index += 1;
  }
  return 0;
}

export const CoinStoreMobile = ({
  timerPack,
  exclusiveDeals,
  topPlans,
  onPackSelect,
  onRecharge,
  isMember,
  featuredWeeklyPlan,
  basicWeeklyPlan,
  freeTrial = null,
  introCard = null,
  highlightedSubscriptionId = null,
  subscriptionPlans = null,
  paymentInProgress = false,
  coinBalance = null,
  onOpenCoinHistory,
  pendingPurchase = null,
}: CoinStoreMobileProps) => {
  useEffect(() => {
    const id = "znw-instrument-sans";
    if (document.getElementById(id)) return;
    const link = document.createElement("link");
    link.id = id;
    link.rel = "stylesheet";
    link.href =
      "https://fonts.googleapis.com/css2?family=Instrument+Sans:wght@400;500;600&display=swap";
    document.head.appendChild(link);
  }, []);

  const weeklyPlans = useMemo(() => {
    const listed =
      subscriptionPlans && subscriptionPlans.length > 0
        ? storeWeeklyPlans({
            isMember,
            featuredWeeklyPlan,
            basicWeeklyPlan,
            subscriptionPlans,
          })
        : uniqueWeeklyPlans(isMember, featuredWeeklyPlan, basicWeeklyPlan);
    return highlightedPlanFirst(
      [...listed].sort(comparePlanPrice),
      highlightedSubscriptionId,
    );
  }, [
    isMember,
    featuredWeeklyPlan,
    basicWeeklyPlan,
    subscriptionPlans,
    highlightedSubscriptionId,
  ]);

  const offers = useMemo(() => {
    const hiddenIds = new Set(weeklyPlans.map((plan) => plan.id));
    if (freeTrial) hiddenIds.add(freeTrial.planId);
    const packs: CoinStorePack[] = [];
    if (timerPack && !hiddenIds.has(timerPack.id)) packs.push(timerPack);
    const seen = new Set(packs.map((pack) => pack.id));
    for (const pack of [...exclusiveDeals, ...topPlans]) {
      if (seen.has(pack.id) || hiddenIds.has(pack.id)) continue;
      seen.add(pack.id);
      packs.push(pack);
    }
    return splitCoinStoreOffers(packs);
  }, [timerPack, exclusiveDeals, topPlans, weeklyPlans, freeTrial]);

  const busyLabelFor = (id: number) =>
    pendingPurchase?.id === id ? "Loading" : null;
  const rowDisabled = (id: number) =>
    paymentInProgress && pendingPurchase?.id !== id;

  const buy = (pack: CoinStorePack, index: number) => {
    if (paymentInProgress) return;
    onPackSelect(pack, index);
    onRecharge(pack);
  };

  const indexFor = (pack: CoinStorePack) =>
    getCoinPackStoreIndex(pack.id, timerPack, exclusiveDeals, topPlans);

  const hasRows =
    offers.starter != null ||
    offers.mostPurchased != null ||
    offers.oneTime.length > 0 ||
    weeklyPlans.length > 0 ||
    freeTrial != null ||
    introCard != null;

  return (
    <div
      className="relative flex h-dvh flex-col overflow-hidden bg-[#011735] md:hidden"
      style={{ fontFamily: STORE_FONT }}
    >
      <StoreTopGlow />
      <header className="relative shrink-0 px-6 pt-[55px]">
        <div className="flex items-center justify-between gap-3">
          <h1 className="inline-flex min-h-11 items-center py-1 text-[22px] font-semibold leading-none text-white">
            Coin Store
          </h1>
          <button
            type="button"
            onClick={() => onOpenCoinHistory?.("help")}
            disabled={paymentInProgress}
            className="inline-flex min-h-11 shrink-0 touch-manipulation items-center disabled:opacity-40"
          >
            <span className="inline-flex items-center gap-[5px] rounded-[21px] bg-[#0A2548] py-1 pl-1.5 pr-2 text-[14px] font-normal text-[#E9E7E9]">
              <HelpMark />
              Help
            </span>
          </button>
        </div>
        {coinBalance != null ? (
          <button
            type="button"
            onClick={() => onOpenCoinHistory?.("coin_balance")}
            disabled={paymentInProgress}
            className="mx-auto mt-1 flex w-fit min-h-11 max-w-full touch-manipulation items-center gap-1.5 disabled:opacity-40"
            aria-label={`${formatBalance(coinBalance)} coins`}
          >
            <FigmaCoin className="h-9 w-9 shrink-0" />
            <span className="truncate text-[28px] font-semibold leading-none text-white">
              {formatBalance(coinBalance)}
            </span>
            <BalanceChevron />
          </button>
        ) : null}
      </header>

      <main className="relative flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto overscroll-contain px-6 pb-[max(2rem,env(safe-area-inset-bottom))] pt-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden [&>*]:shrink-0">
        {!hasRows && (
          <div className="rounded-[16px] bg-[rgba(10,37,72,0.3)] px-6 py-10 text-center">
            <p className="text-sm text-white/70">
              There are no coin packs available right now. Please try again
              later.
            </p>
          </div>
        )}

        {introCard ? (
          <SequencedIntroCard
            card={introCard}
            disabled={rowDisabled(
              introCard.kind === "coin" ? introCard.pack.id : introCard.plan.id,
            )}
            busyLabel={busyLabelFor(
              introCard.kind === "coin" ? introCard.pack.id : introCard.plan.id,
            )}
            onBuy={(pack) => buy(pack, 0)}
          />
        ) : freeTrial ? (
          <TrialBanner
            trial={freeTrial}
            disabled={rowDisabled(freeTrial.planId)}
            busyLabel={busyLabelFor(freeTrial.planId)}
            onBuy={() => buy(freeTrialToStorePack(freeTrial), 0)}
          />
        ) : null}

        {offers.starter && (
          <section className="flex flex-col gap-2">
            <h2 className="text-[16px] font-medium leading-5 text-white">
              Starter Pack
            </h2>
            <PackRow
              pack={offers.starter}
              tone="starter"
              disabled={rowDisabled(offers.starter.id)}
              busyLabel={busyLabelFor(offers.starter.id)}
              onBuy={() => buy(offers.starter!, indexFor(offers.starter!))}
            />
          </section>
        )}

        {offers.mostPurchased && (
          <section className="flex flex-col gap-2">
            <h2 className="text-[16px] font-medium leading-5 text-white">
              Most Purchased
            </h2>
            <PackRow
              pack={offers.mostPurchased}
              tone="highlight"
              disabled={rowDisabled(offers.mostPurchased.id)}
              busyLabel={busyLabelFor(offers.mostPurchased.id)}
              onBuy={() =>
                buy(offers.mostPurchased!, indexFor(offers.mostPurchased!))
              }
            />
          </section>
        )}

        {offers.oneTime.length > 0 && (
          <section className="flex flex-col gap-4">
            <h2 className="text-[16px] font-medium leading-5 text-white">
              One Time Purchase
            </h2>
            <div className="flex flex-col gap-2">
              {[...offers.oneTime].sort(comparePackPrice).map((pack) => (
                <PackRow
                  key={pack.id}
                  pack={pack}
                  tone="plain"
                  disabled={rowDisabled(pack.id)}
                  busyLabel={busyLabelFor(pack.id)}
                  onBuy={() => buy(pack, indexFor(pack))}
                />
              ))}
            </div>
          </section>
        )}

        {weeklyPlans.length > 0 && (
          <section className="flex flex-col gap-2">
            <h2 className="text-[16px] font-medium leading-5 text-white">
              Weekly Plan
            </h2>
            <div className="flex flex-col gap-2">
              {weeklyPlans.map((plan) => {
                const pack = weeklyPlanToStorePack(plan);
                const highlighted = isHighlightedSubscription(
                  plan,
                  highlightedSubscriptionId,
                );
                return (
                  <PackRow
                    key={plan.id}
                    pack={pack}
                    tone="plain"
                    showOffer={false}
                    highlighted={highlighted}
                    disabled={rowDisabled(pack.id)}
                    busyLabel={busyLabelFor(pack.id)}
                    onBuy={() => buy({ ...pack, purchaseSurface: "weekly" }, indexFor(pack))}
                  />
                );
              })}
            </div>
          </section>
        )}
      </main>
    </div>
  );
};
