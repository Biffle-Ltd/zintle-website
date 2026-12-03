import React, { useEffect, useMemo, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import type { CoinStorePack } from "./CoinStoreMobile";
import { QuickRechargePopup } from "./QuickRechargePopup";
import { QuickRechargePopupBiffle } from "./QuickRechargePopupBiffle";
import { isBiffleOrganisationId } from "../utils/organisationIdFromUrl";
import { fetchCoinPackDetails } from "../utils/coinPacksApi";
import { fetchSubscriptionPlans } from "../utils/subscriptionPlansApi";
import type { CoinStoreSubscriptionPlans } from "../utils/subscriptionPacksPayload";
import { resolveStoreIntroCard } from "../utils/freeTrialOffer";
import { isStaleCatalogFetch } from "../utils/catalogFetchEpoch";
import type { AfterCheckoutPollResult } from "../utils/coinCheckoutOptions";
import { catalogPriceDisplay } from "../utils/coinStoreOffer";
import {
  recommendLowestPackForOneMinute,
  type QuickRechargeCallContext,
} from "../utils/quickRecharge";
import {
  parseCoinPixelContext,
  sendCoinCtaClicked,
  sendCoinPackSelected,
} from "../utils/pixelEvents";
import {
  pendingPurchaseFromPack,
  toCoinPackForAnalytics,
} from "../utils/coinStoreVisiblePacks";
import { getPaymentGatewayFromUrl } from "../utils/paymentGateway";
import { retainLockUntilCheckoutSettles } from "../utils/paymentCheckoutIframeLoad";
import { isApiErrorCode } from "../utils/apiRequestError";
import { bustCoinStoreCatalogCache } from "../utils/bustCoinStoreCatalog";
import { refreshCoinStoreCatalog } from "../utils/coinStoreRefresh";

function gridFromCatalog(all: CoinStorePack[], biffle: boolean): CoinStorePack[] {
  const micropacks = all.filter((pack) => pack.is_micropack);
  if (biffle) return micropacks.length > 0 ? micropacks : all;
  const featured = all.find(
    (pack) => !pack.is_micropack && /recommend/i.test(pack.name ?? ""),
  );
  const quick = featured ? [...micropacks, featured] : micropacks;
  return quick.length > 0 ? quick : all;
}

export function WebCallQuickRechargeOverlay({
  organisationId,
  authToken,
  walletBalance,
  callPrice,
  createOrderAndInitiatePayment,
  onRecharged,
  onClose,
}: {
  organisationId: string;
  authToken: string;
  walletBalance: number;
  callPrice: number;
  createOrderAndInitiatePayment: (
    coinPackId: number | string,
    token?: string | null,
    options?: {
      suppressPaymentStatusPopup?: boolean;
      onCheckoutClosed?: () => void;
      onAfterCheckoutPoll?: (
        result: AfterCheckoutPollResult,
      ) => void | Promise<void>;
    },
    organisationId?: string,
  ) => Promise<{ checkoutLaunched: boolean }>;
  onRecharged: () => void;
  onClose: () => void;
}) {
  const isBiffle = isBiffleOrganisationId(organisationId);
  const location = useLocation();
  const [catalog, setCatalog] = useState<CoinStorePack[]>([]);
  const [subscriptionPlans, setSubscriptionPlans] =
    useState<CoinStoreSubscriptionPlans | null>(null);
  const [showAllPacks, setShowAllPacks] = useState(false);
  const [packs, setPacks] = useState<CoinStorePack[]>([]);
  const [selected, setSelected] = useState<CoinStorePack | null>(null);
  const selectedRef = useRef<CoinStorePack | null>(null);
  const [headerPack, setHeaderPack] = useState<{
    coins: number;
    price: number;
  } | null>(null);
  const [paying, setPaying] = useState(false);
  const [pendingPurchase, setPendingPurchase] = useState<ReturnType<
    typeof pendingPurchaseFromPack
  > | null>(null);
  const [loading, setLoading] = useState(true);
  const payingRef = useRef(false);
  const aliveRef = useRef(true);

  const callContext: QuickRechargeCallContext = useMemo(
    () => ({
      walletBalance,
      callPrice,
      callType: "audio",
    }),
    [walletBalance, callPrice],
  );

  const applyCatalog = (all: CoinStorePack[]) => {
    const grid = gridFromCatalog(all, isBiffle);
    setCatalog(all);
    setPacks(grid);
    const current = selectedRef.current;
    const stillThere =
      current != null &&
      all.some(
        (row) =>
          row.id === current.id &&
          (row.product_id ?? "") === (current.product_id ?? ""),
      );
    if (stillThere) return;
    const pick = grid[0] ?? null;
    selectedRef.current = pick;
    setSelected(pick);
    setHeaderPack(pick ? { coins: pick.coins, price: pick.price } : null);
  };

  const reloadCallCatalog = () => {
    void fetchCoinPackDetails(organisationId, window.location.search)
      .then((all) => {
        if (aliveRef.current) applyCatalog(all);
      })
      .catch((err) => {
        if (isStaleCatalogFetch(err)) return;
      });
    if (!isBiffle || !authToken) return;
    void fetchSubscriptionPlans(authToken, organisationId)
      .then((plans) => {
        if (aliveRef.current) setSubscriptionPlans(plans);
      })
      .catch((err) => {
        if (isStaleCatalogFetch(err)) return;
      });
  };

  useEffect(() => {
    let cancelled = false;
    aliveRef.current = true;
    void fetchCoinPackDetails(organisationId, window.location.search)
      .then((all) => {
        if (cancelled) return;
        setCatalog(all);
        const grid = gridFromCatalog(all, isBiffle);
        setPacks(grid);
        const recommended = recommendLowestPackForOneMinute(
          callContext,
          grid.map((p) => ({
            id: p.id,
            coins: p.coins,
            price: isBiffle ? catalogPriceDisplay(p).main : p.price,
            name: p.name,
            isWeekly: false,
          })),
        );
        const pick =
          grid.find((p) => p.id === recommended?.id) ?? grid[0] ?? null;
        if (pick) {
          selectedRef.current = pick;
          setSelected(pick);
          setHeaderPack({ coins: pick.coins, price: pick.price });
        }
      })
      .catch((err) => {
        if (cancelled || isStaleCatalogFetch(err)) return;
        setPacks([]);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    if (isBiffle && authToken) {
      void fetchSubscriptionPlans(authToken, organisationId)
        .then((plans) => {
          if (!cancelled) setSubscriptionPlans(plans);
        })
        .catch((err) => {
          if (isStaleCatalogFetch(err)) return;
        });
    }
    return () => {
      cancelled = true;
      aliveRef.current = false;
    };
    // Load packs once when the sheet opens. Wallet ticks must not reset the pick.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [organisationId]);

  const stopPaying = () => {
    payingRef.current = false;
    setPaying(false);
    setPendingPurchase(null);
  };

  const pay = async (pkg?: CoinStorePack) => {
    const target = pkg ?? selectedRef.current;
    if (!target || payingRef.current) return;
    payingRef.current = true;
    setPaying(true);
    setPendingPurchase(pendingPurchaseFromPack(target));
    const handoff = retainLockUntilCheckoutSettles(
      getPaymentGatewayFromUrl() === "PhonePe" ? "phonepe" : "easebuzz",
      stopPaying,
    );
    const slowStart = window.setTimeout(() => handoff.onClosed(), 45_000);
    try {
      const result = await createOrderAndInitiatePayment(
        target.id,
        authToken,
        {
          suppressPaymentStatusPopup: true,
          onCheckoutClosed: handoff.onClosed,
          onAfterCheckoutPoll: ({ status }) => {
            handoff.onClosed();
            if ((status || "").toUpperCase() === "SUCCESS") onRecharged();
          },
        },
        organisationId,
      );
      window.clearTimeout(slowStart);
      if (!result.checkoutLaunched) handoff.onClosed();
      else handoff.armGiveUp();
    } catch (err) {
      window.clearTimeout(slowStart);
      if (isApiErrorCode(err, "intro_coin_pack_already_purchased")) {
        bustCoinStoreCatalogCache(organisationId, authToken);
        refreshCoinStoreCatalog();
        reloadCallCatalog();
      }
      handoff.onClosed();
    }
  };

  const pixelContext = () => {
    const parsed = parseCoinPixelContext(location.search, location.pathname);
    if (parsed) return parsed;
    if (!authToken) return null;
    const params = new URLSearchParams(location.search);
    params.set("id", authToken);
    params.set("organisation_id", organisationId);
    return parseCoinPixelContext(params.toString(), "/coins");
  };

  const openMorePacks = () => {
    sendCoinCtaClicked(pixelContext(), { cta: "more_plans" });
    setShowAllPacks(true);
  };

  const choosePack = (pkg: CoinStorePack) => {
    selectedRef.current = pkg;
    setSelected(pkg);
  };

  const popupProps = {
    packs: showAllPacks ? catalog : packs,
    selectedPackageId: selected?.id ?? null,
    onPackSelect: (pkg: CoinStorePack, index: number) => {
      if (payingRef.current) return;
      choosePack(pkg);
      const ctx = pixelContext();
      const analyticsPack = toCoinPackForAnalytics(pkg, undefined, {
        catalogOffer: !isBiffle,
      });
      sendCoinPackSelected(ctx, analyticsPack, index);
      if (isBiffle) return;
      sendCoinCtaClicked(ctx, {
        cta: "pack",
        pack: analyticsPack,
      });
    },
    onContinue: (pkg?: CoinStorePack) => {
      const clicked =
        pkg != null && typeof pkg.id === "number" && typeof pkg.price === "number"
          ? pkg
          : undefined;
      if (clicked) choosePack(clicked);
      void pay(clicked);
    },
    isMember: false,
    featuredWeeklyPlan: null,
    basicWeeklyPlan: null,
    timerPack: null,
    callContext,
    surface: "in_call_coin_popup" as const,
    headerPack,
    paymentInProgress: paying,
    pendingPurchase,
  };

  const offerKind = subscriptionPlans?.freeTrialOffer.offerKind;
  const weeklyFollowUp =
    subscriptionPlans != null &&
    (subscriptionPlans.highlightedSubscriptionId != null ||
      offerKind === "subscription");
  const callIntro =
    subscriptionPlans != null &&
    (offerKind === "coin_pack" || offerKind === "subscription")
      ? resolveStoreIntroCard({
          isMember: false,
          offer: subscriptionPlans.freeTrialOffer,
          plans: subscriptionPlans.plans,
        })
      : null;

  if (!isBiffle) {
    return (
      <div className="absolute inset-0 z-20 flex items-end justify-center">
        <button
          type="button"
          className="absolute inset-0 bg-[rgba(255,255,255,0.08)] backdrop-blur-[10px]"
          aria-label="Close"
          onClick={onClose}
        />
        <div className="relative z-10 mb-[max(10px,env(safe-area-inset-bottom))] flex max-h-[calc(100dvh-env(safe-area-inset-top)-env(safe-area-inset-bottom)-16px)] w-[min(388px,calc(100%-16px))] min-h-0 flex-col">
          <button
            type="button"
            onClick={onClose}
            className="absolute -top-12 right-0 z-20 flex h-10 w-10 items-center justify-center rounded-full bg-[#0A2548] text-white"
            aria-label="Close"
          >
            <i className="fa-solid fa-xmark text-xl" aria-hidden />
          </button>
          {loading ? (
            <div className="flex items-center justify-center rounded-[26px] bg-[#011735] py-16">
              <div className="h-8 w-8 animate-spin rounded-full border-2 border-white/20 border-t-white" />
            </div>
          ) : (
            <QuickRechargePopup
              {...popupProps}
              oneTimeLimit={showAllPacks ? null : 2}
              coinBalance={walletBalance}
              onMorePlans={showAllPacks ? undefined : openMorePacks}
            />
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="absolute inset-0 z-20 flex flex-col justify-end">
      <button
        type="button"
        className="absolute inset-0 bg-black/50"
        aria-label="Close"
        onClick={onClose}
      />
      <div className="relative z-10 flex max-h-[92dvh] min-h-0 w-full flex-col overflow-hidden rounded-t-3xl bg-white [&_h2]:pr-12">
        <button
          type="button"
          onClick={onClose}
          className="absolute right-3 top-3 z-20 flex h-10 w-10 items-center justify-center rounded-full text-gray-600 hover:bg-gray-100"
          aria-label="Close"
        >
          <i className="fa-solid fa-xmark text-xl" aria-hidden />
        </button>
        {loading ? (
          <div className="flex items-center justify-center py-16">
            <div className="h-8 w-8 animate-spin rounded-full border-2 border-neutral-200 border-t-neutral-700" />
          </div>
        ) : (
          <QuickRechargePopupBiffle
            layout="sheet"
            packs={showAllPacks ? catalog : packs}
            subscriptionPlans={weeklyFollowUp ? subscriptionPlans?.plans ?? null : null}
            highlightedSubscriptionId={
              weeklyFollowUp
                ? subscriptionPlans?.highlightedSubscriptionId ?? null
                : null
            }
            introCard={callIntro}
            offerLimit={showAllPacks ? null : 3}
            onMorePlans={showAllPacks ? undefined : openMorePacks}
            selectedPackageId={selected?.id ?? null}
            onPackSelect={(pkg) => {
              if (payingRef.current) return;
              selectedRef.current = pkg;
              setSelected(pkg);
            }}
            onContinue={(pkg) => {
              const clicked =
                pkg != null && typeof pkg.id === "number" ? pkg : undefined;
              if (clicked) {
                selectedRef.current = clicked;
                setSelected(clicked);
              }
              void pay(clicked ?? selectedRef.current ?? undefined);
            }}
            isMember={false}
            featuredWeeklyPlan={null}
            basicWeeklyPlan={null}
            timerPack={null}
            callContext={callContext}
            surface="in_call_coin_popup"
            headerPack={headerPack}
            coinBalance={walletBalance}
            paymentInProgress={paying}
            pendingPurchase={pendingPurchase}
          />
        )}
      </div>
    </div>
  );
}
