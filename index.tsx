import { appHeaders, isCheeboApp } from "./utils/appIdFromUrl";
import "./styles/app.css";
import React, {
  Suspense,
  useState,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useCallback,
} from "react";
import { createRoot } from "react-dom/client";
import {
  BrowserRouter,
  Routes,
  Route,
  Link,
  Navigate,
  useNavigate,
  useLocation,
} from "react-router-dom";
import { PaymentStatusPopup } from "./components/PaymentStatusPopup";
import { PhoneOtpLoginScreen } from "./components/PhoneOtpLoginScreen";
import {
  CoinStoreMobile,
  resolveTimerPack,
  TIMER_COIN_PRODUCT_ID,
  type CoinStorePack,
  type SubscriptionPlan,
} from "./components/CoinStoreMobile";
import { QuickRechargePopup } from "./components/QuickRechargePopup";
import { CoinStoreSkeleton } from "./components/CoinStoreSkeleton";
import { StoreThemeProvider } from "./components/storeTheme";
import { CheeboCoinIcon } from "./components/CheeboCoinIcon";
import { WelcomeBackOfferSkeleton } from "./components/WelcomeBackOfferSkeleton";
import { SubscriptionsSkeleton } from "./components/SubscriptionsSkeleton";
import { campaignCtaGradientStyle } from "./components/CampaignCta";
import { COIN_ICON_CLASS, ZintleCoinIcon } from "./components/ZintleCoinIcon";
import { CheckIcon, CloseIcon, ShieldIcon } from "./components/UiIcons";
import {
  BIFFLE_COIN_ICON_CLASS,
  BiffleCoinIcon,
} from "./components/BiffleCoinIcon";
import {
  isQuickRechargeFromSearch,
  parseCoinPixelContext,
  coinPurchaseSurfaceFromSearch,
  isInSessionCoinPopupSurface,
  isStartSessionCoinPopupSurface,
  isChatCoinPopupSurface,
  isCallCoinPopupSurface,
  sendCoinCtaClicked,
  sendCoinPackSelected,
  sendCoinPaymentFailed,
  sendCoinPaymentInitiated,
  sendCoinPaymentSuccess,
  sendCoinStoreViewed,
  sendIframeLoaded,
  sendQuickRechargePopupViewed,
  type CoinPackForAnalytics,
  type ParsedCoinPixelContext,
} from "./utils/pixelEvents";
import { headerSafeToken } from "./utils/headerSafeToken";
import {
  notifyNativeCoinPurchaseFailure,
  notifyNativeCoinPurchaseInitiated,
  notifyNativeCoinPurchaseSuccess,
} from "./utils/reactNativePurchaseBridge";
import {
  DEFAULT_ORGANISATION_ID,
  getOrganisationIdFromSearch,
  isBiffleOrganisationId,
  normalizePathBasename,
} from "./utils/organisationIdFromUrl";
import {
  ZINTLE_POST_LOGIN_REDIRECT_KEY,
} from "./utils/postLoginRedirect";
import {
  canonicalizeWebCallPostLoginPath,
  destinationKeepsPaywallBackStops,
  fetchWalletBalance,
  settlePaywallBackStops,
  webCallPathAfterLogin,
} from "./utils/webCall";
import { persistWebCallLoginOption } from "./utils/webCampaign";
import { installTapFadeFeedback } from "./utils/tapFade";
import { clearChunkReloadFlag, lazyWithRetry } from "./utils/lazyWithRetry";
import { AppErrorBoundary } from "./components/AppErrorBoundary";
import { WebCallCampaign } from "./pages/WebCallCampaign";
import { CoinHistory } from "./pages/CoinHistory";
import { navigateAfterCampaignLoginGate } from "./utils/campaignLanguageGate";
import {
  CAMPAIGN_HINDI_LANGUAGE_CODE,
  CAMPAIGN_TAMIL_LANGUAGE_CODE,
  isCampaignLanguagePickerFlow,
  isCampaignTamilLanguageFlag,
} from "./utils/campaignTamilFlag";
import {
  isCampaignPostLoginRedirect,
  parseIsCampaignParam,
} from "./utils/campaignPixelEvents";
import { sendMetaPixelPageView } from "./utils/metaPixel";
import {
  clearAllJwtStorage,
  getJwtFromStorage,
  hasAnyJwtInStorage,
  resolvePageAuthToken,
} from "./utils/authStorage";
import {
  buildRecommendablePacks,
  parseQuickRechargeCallContext,
  recommendLowestPackForOneMinute,
  resolveInCallDefaultPack,
  resolveStartSessionDefaultPack,
} from "./utils/quickRecharge";
import { HOST } from "./utils/host";
import {
  formatPublicCount,
  formatStatsAsOf,
  parsePublicStats,
  zintleStatsUrl,
  type ZintlePublicStats,
} from "./utils/zintleStats";
import {
  getLoginContactForOrganisation,
  maskLoginPhone,
} from "./utils/loginContactStorage";
import {
  clearCachedUserDetails,
  fetchUserDetails,
  firstActiveLanguageCode,
  updateUserLanguages,
} from "./utils/userProfileApi";
import { fetchSubscriptionPlans, EMPTY_COIN_STORE_PLANS, type CoinStoreSubscriptionPlans } from "./utils/subscriptionPlansApi";
import { readQueryWithPrivate } from "./utils/privateQuery";
import {
  coinStoreSessionKey,
  parseIsMemberQueryParam,
  readInitialCoinPacksState,
  seedCoinStoreMembership,
} from "./utils/coinStoreBootstrap";
import {
  rememberZintleSkipTrial,
  zintleCoinStoreSkipTrial,
} from "./utils/skipTrialQuery";
import {
  clearAllApiCache,
  discardBootPrefetch,
  tokenFingerprint,
} from "./utils/webviewApiCache";
import {
  appendPhonePeChromeWVParam,
  openPhonePeIframeCheckout,
} from "./utils/phonePeIframeCheckout";
import {
  retainLockUntilCheckoutSettles,
  watchPaymentCheckoutIframeLoad,
} from "./utils/paymentCheckoutIframeLoad";
import { fetchCoinPackDetails, readCachedCoinPacks } from "./utils/coinPacksApi";
import {
  loadEasebuzzCheckoutScript,
  loadPhonePeCheckoutScript,
} from "./utils/paymentCheckoutScripts";
import {
  openMandateRedirectUrl,
  resolveMandateRedirectUrl,
  waitForUpiHandoff,
} from "./utils/upiMandateLaunch";
import {
  fetchMandateStatus,
  isMandateActive,
  isMandateFailure,
  MANDATE_STATUS_POLL_INTERVAL_MS,
  normalizeMandateState,
} from "./utils/mandateStatus";
import {
  coinPaymentFailureReason,
  normalizeCoinPaymentStatus,
  shouldKeepPollingCoinPayment,
} from "./utils/coinPaymentStatus";
import {
  getPaymentGatewayFromUrl,
  PAYMENT_GATEWAY,
  PAYMENT_GATEWAY_MAP,
  type PaymentGateway,
} from "./utils/paymentGateway";
import type { CreateOrderPixelOptions as BaseCreateOrderPixelOptions } from "./utils/coinCheckoutOptions";
import { catalogPriceDisplay, creditedCoinCount, packCardFigures } from "./utils/coinStoreOffer";
import {
  APP_SHELL_DOCUMENT_TITLE,
  getRouteMeta,
  isAppShellPath,
  ORGANIZATION_JSON_LD,
} from "./utils/routeMeta";
import {
  analyticsFlagsForStorePack,
  enrichStorePackWithWeeklyPlan,
  isCatalogCoinPack,
  isTrialBannerPurchase,
  pendingPurchaseFromPack,
  getVisibleCoinStorePacks,
  getVisibleQuickRechargePacks,
  getZintleQuickRechargeSheetPacks,
  getZintleVisibleStorePacks,
  toCoinPackForAnalytics,
  weeklyPlanToStorePack,
} from "./utils/coinStoreVisiblePacks";
import {
  freeTrialToStorePack,
  preferFreeTrialSelection,
  resolveCoinStoreTrialSurface,
  resolveStoreIntroCard,
  selectionAfterMembershipCheck,
  withholdUnconfirmedTrial,
} from "./utils/freeTrialOffer";
import { bustCoinStoreCatalogCache } from "./utils/bustCoinStoreCatalog";
import {
  refreshCoinStoreBalance,
  refreshCoinStoreCatalog,
  setCoinBalanceRefresh,
  setCoinStoreRefresh,
  setSubscriptionPlansRefresh,
} from "./utils/coinStoreRefresh";
import { ApiRequestError, apiErrorCode, isApiErrorCode } from "./utils/apiRequestError";
import { isStaleCatalogFetch } from "./utils/catalogFetchEpoch";
import {
  clearTrackedMandate,
  peekTrackedMandate,
  saveTrackedMandate,
  takeTrackedMandate,
} from "./utils/trackedMandatePurchase";

const FBRedirect = lazyWithRetry(() => import("./pages/FbRedirect"));
const About = lazyWithRetry(() =>
  import("./pages/About").then((m) => ({ default: m.About })),
);
const Contact = lazyWithRetry(() =>
  import("./pages/Contact").then((m) => ({ default: m.Contact })),
);
const Safety = lazyWithRetry(() =>
  import("./pages/Safety").then((m) => ({ default: m.Safety })),
);
const Guidelines = lazyWithRetry(() =>
  import("./pages/Guidelines").then((m) => ({ default: m.Guidelines })),
);
const Privacy = lazyWithRetry(() =>
  import("./pages/Privacy").then((m) => ({ default: m.Privacy })),
);
const Terms = lazyWithRetry(() =>
  import("./pages/Terms").then((m) => ({ default: m.Terms })),
);
const Refund = lazyWithRetry(() =>
  import("./pages/Refund").then((m) => ({ default: m.Refund })),
);
const ChildSafety = lazyWithRetry(() =>
  import("./pages/ChildSafety").then((m) => ({ default: m.ChildSafety })),
);
const Creators = lazyWithRetry(() =>
  import("./pages/Creators").then((m) => ({ default: m.Creators })),
);
const Subscriptions = lazyWithRetry(() =>
  import("./pages/Subscriptions").then((m) => ({ default: m.Subscriptions })),
);
const Campaign = lazyWithRetry(() =>
  import("./pages/Campaign").then((m) => ({ default: m.Campaign })),
);
const CampaignLanguage = lazyWithRetry(() =>
  import("./pages/CampaignLanguage").then((m) => ({
    default: m.CampaignLanguage,
  })),
);
const WebCallRoom = lazyWithRetry(() =>
  import("./pages/WebCallRoom").then((m) => ({
    default: m.WebCallRoom,
  })),
);
const WebCallLanguage = lazyWithRetry(() =>
  import("./pages/WebCallMatch").then((m) => ({
    default: m.WebCallLanguage,
  })),
);
const WebCallGender = lazyWithRetry(() =>
  import("./pages/WebCallMatch").then((m) => ({
    default: m.WebCallGender,
  })),
);
const WebCallIncoming = lazyWithRetry(() =>
  import("./pages/WebCallIncoming").then((m) => ({
    default: m.WebCallIncoming,
  })),
);
const WelcomeBackOffer = lazyWithRetry(() =>
  import("./pages/WelcomeBackOffer").then((m) => ({
    default: m.WelcomeBackOffer,
  })),
);
const PaymentStatus = lazyWithRetry(() =>
  import("./pages/PaymentStatus").then((m) => ({ default: m.PaymentStatus })),
);
const QuickRechargePopupBiffle = lazyWithRetry(() =>
  import("./components/QuickRechargePopupBiffle").then((m) => ({
    default: m.QuickRechargePopupBiffle,
  })),
);
const CoinStoreMobileBiffle = lazyWithRetry(() =>
  import("./components/CoinStoreMobileBiffle").then((m) => ({
    default: m.CoinStoreMobileBiffle,
  })),
);

// Biffle's store is a separate chunk. Start it with the document so it overlaps
// the catalog request instead of waiting until React asks for it.
if (typeof window !== "undefined") {
  const bootPath = (window.location.pathname || "/").replace(/\/+$/, "") || "/";
  if (
    bootPath === "/coins" &&
    isBiffleOrganisationId(
      getOrganisationIdFromSearch(window.location.search, bootPath),
    )
  ) {
    void import("./components/QuickRechargePopupBiffle");
    void import("./components/CoinStoreMobileBiffle");
  }
}

export { PAYMENT_GATEWAY };

const EASEBUZZ_KEY = import.meta.env.VITE_EASEBUZZ_KEY;
const EASEBUZZ_ENV = import.meta.env.VITE_EASEBUZZ_ENV;

// Global callback for showing payment status popup
let showPaymentStatusCallback: ((status: string) => void) | null = null;
export const setPaymentStatusCallback = (
  callback: (status: string) => void,
) => {
  showPaymentStatusCallback = callback;
};

export const setRefreshCoinPacksCallback = setCoinStoreRefresh;

type LastTrackedCoinPurchase = {
  orderId: string;
  orderUuid: string;
  coinPackId: number;
  amount: number;
  coinQuantity: number;
  pixelContext: ParsedCoinPixelContext;
};

let lastTrackedCoinPurchaseRef: LastTrackedCoinPurchase | null = null;
const settledCoinOrderUuids = new Set<string>();

function claimCoinOrderSettlement(orderUuid: string): boolean {
  if (settledCoinOrderUuids.has(orderUuid)) return false;
  settledCoinOrderUuids.add(orderUuid);
  return true;
}

function clearTrackedCoinPurchase(ref: LastTrackedCoinPurchase): void {
  if (lastTrackedCoinPurchaseRef === ref) lastTrackedCoinPurchaseRef = null;
}

function fireDefaultCoinPackSelected(
  pixelContext: ParsedCoinPixelContext | null,
  pack: CoinStorePack,
  visiblePacks: CoinStorePack[],
  alreadySentRef: { current: boolean },
  featuredWeeklyPlan: SubscriptionPlan | null,
  basicWeeklyPlan: SubscriptionPlan | null,
  freeTrialPlanId?: number | null,
  catalogOffer = false,
): void {
  if (alreadySentRef.current || !pixelContext) return;
  const index = visiblePacks.findIndex((p) => p.id === pack.id);
  if (index < 0) return;
  alreadySentRef.current = true;
  sendCoinPackSelected(
    pixelContext,
    toCoinPackForAnalytics(
      pack,
      analyticsFlagsForStorePack(
        pack,
        featuredWeeklyPlan,
        basicWeeklyPlan,
        freeTrialPlanId,
      ),
      { catalogOffer },
    ),
    index,
    { selected_by_default: true },
  );
}

const COIN_PAYMENT_POLL_INTERVAL_MS = 5000;
const COIN_PAYMENT_POLL_MAX_ATTEMPTS = 8;

type CreateOrderPaymentResult = {
  order?: unknown;
  payment?: unknown;
  checkoutLaunched: boolean;
};

type CreateOrderPixelOptions = BaseCreateOrderPixelOptions & {
  pixelContext?: ParsedCoinPixelContext | null;
  coinPack?: CoinPackForAnalytics;
};

let coinCheckoutPollOptionsRef: Pick<
  CreateOrderPixelOptions,
  "suppressPaymentStatusPopup" | "onAfterCheckoutPoll"
> | null = null;

// --- Membership status fetch helper ---

type MembershipStatusResult = {
  isMember: boolean;
};

async function fetchMembershipStatus(
  token: string,
  organisationId: string,
  signal?: AbortSignal,
): Promise<MembershipStatusResult> {
  const data = await fetchUserDetails(token, organisationId, signal);
  return { isMember: Boolean(data.is_member) };
}

type CoinOrderPayload = {
  id?: number | string;
  order_uuid?: string;
  mandate_uuid?: string | number | null;
};

type CoinOrderApiResponse = {
  detail?: string;
  error_message?: string;
  error_code?: string;
  data?: CoinOrderPayload;
};

type InitiatePaymentPayload = {
  access_token?: string;
};

type InitiatePaymentApiResponse = {
  detail?: string;
  error_message?: string;
  data?: InitiatePaymentPayload;
};

type CoinPackValidatePayload = {
  payment_status?: string;
  failure_reason?: string;
  message?: string;
};

type CoinPackValidateApiResponse = {
  data?: CoinPackValidatePayload;
};


type CoinStoreMembershipState = {
  isMember: boolean;
} & CoinStoreSubscriptionPlans;

function plansFromMembership(
  state: CoinStoreMembershipState,
): CoinStoreSubscriptionPlans {
  const { isMember: _isMember, ...plans } = state;
  return plans;
}

/** Fetches is_member from get-user-details, then subscription plans when non-member. */
async function syncCoinStoreMembershipState(
  token: string,
  organisationId: string,
  signal?: AbortSignal,
): Promise<CoinStoreMembershipState> {
  const { isMember } = await fetchMembershipStatus(
    token,
    organisationId,
    signal,
  );
  if (isMember) {
    if (typeof window !== "undefined") {
      discardBootPrefetch(window.__ZNW_SUBSCRIPTION_PACKS);
    }
    return {
      isMember: true,
      ...EMPTY_COIN_STORE_PLANS,
    };
  }
  try {
    const plans = await fetchSubscriptionPlans(token, organisationId, signal);
    return { isMember: false, ...plans };
  } catch (err) {
    if (isStaleCatalogFetch(err)) throw err;
    // Same as before: plans fetch failed → coin packs only, never a stale mandate CTA.
    return {
      isMember: true,
      ...EMPTY_COIN_STORE_PLANS,
    };
  }
}

// Shared helper to create coin purchase orders
const createCoinOrder = async (
  coinPackId: number | string,
  token?: string | null,
  organisationId: string = DEFAULT_ORGANISATION_ID,
  gateway: PaymentGateway = getPaymentGatewayFromUrl(),
): Promise<CoinOrderApiResponse> => {
  const rawToken = token || getJwtFromStorage(organisationId);
  const jwtToken = headerSafeToken(rawToken);
  const r = await fetch(`${HOST}/api/v1.2/monetization/orders/create/`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(jwtToken ? { Authorization: `Bearer ${jwtToken}` } : {}),
      ...appHeaders(organisationId),
    },
    body: JSON.stringify({
      coin_pack_id: coinPackId,
      payment_gateway: PAYMENT_GATEWAY_MAP[gateway],
    }),
  });
  const rawBody = await r.text();
  let data: CoinOrderApiResponse = {};
  if (rawBody) {
    try {
      data = JSON.parse(rawBody) as CoinOrderApiResponse;
    } catch {
      if (r.ok) throw new Error("Failed to create order");
    }
  }
  if (!r.ok) {
    throw new ApiRequestError(
      data.error_message || data.detail || "Failed to create order",
      r.status,
      apiErrorCode(data),
    );
  }

  return data;
};

// Shared helper to initiate payment after order creation
const initiatePayment = async (
  orderUuid: number | string,
  mandateUuid?: number | string | null,
  token?: string | null,
  organisationId: string = DEFAULT_ORGANISATION_ID,
): Promise<InitiatePaymentApiResponse> => {
  const rawToken = token || getJwtFromStorage(organisationId);
  const jwtToken = headerSafeToken(rawToken);
  const r = await fetch(
    `${HOST}/api/v1.2/monetization/orders/initiate-payment/`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(jwtToken ? { Authorization: `Bearer ${jwtToken}` } : {}),
        ...appHeaders(organisationId),
      },
      body: JSON.stringify({
        order_uuid: orderUuid,
        mandate_uuid: mandateUuid ?? null,
      }),
    },
  );
  const data = (await r.json()) as InitiatePaymentApiResponse;
  if (!r.ok) {
    throw new Error(
      data.error_message || data.detail || "Failed to initiate payment",
    );
  }
  return data;
};

export function extractEasebuzzAccessKey(value: unknown): string {
  if (!value || typeof value !== "string") return "";

  if (value.includes("/pay/")) {
    return value.replace(/\/+$/, "").split("/").pop() ?? "";
  }

  return value;
}

// Backend validation for coin pack payment using order UUID
const validateCoinPackPayment = async (
  orderUuid?: string | null,
  organisationId: string = DEFAULT_ORGANISATION_ID,
  token?: string | null,
  gateway: PaymentGateway = getPaymentGatewayFromUrl(),
  trackedPurchase: LastTrackedCoinPurchase | null = null,
): Promise<string | undefined> => {
  if (!orderUuid) {
    return;
  }
  const rawToken = token || getJwtFromStorage(organisationId);
  const jwtToken = headerSafeToken(rawToken);
  try {
    let endpoint = "";
    if (gateway === "PhonePe") {
      endpoint = "orders/details/";
    } else if (gateway === "Easebuzz") {
      endpoint = "easebuzz/payment/validate/";
    }
    if (!endpoint) {
      return undefined;
    }
    const r = await fetch(`${HOST}/api/v1.2/monetization/${endpoint}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(jwtToken ? { Authorization: `Bearer ${jwtToken}` } : {}),
        ...appHeaders(organisationId),
      },
      body: JSON.stringify({ order_uuid: orderUuid }),
    });
    const data = (await r.json().catch(() => null)) as
      | CoinPackValidateApiResponse
      | null;
    if (!r.ok) {
      console.error("Payment validation failed", { status: r.status, data });
      return undefined;
    }
    console.log("Payment validated", data);

    const paymentStatus = normalizeCoinPaymentStatus(data?.data?.payment_status);
    const ref =
      trackedPurchase &&
      orderUuid &&
      trackedPurchase.orderUuid === String(orderUuid)
        ? trackedPurchase
        : null;
    const terminalStatus =
      paymentStatus === "SUCCESS" ||
      paymentStatus === "FAILED" ||
      paymentStatus === "CANCELLED";
    if (ref && terminalStatus && claimCoinOrderSettlement(ref.orderUuid)) {
      const failReason = coinPaymentFailureReason(
        data?.data?.failure_reason,
        data?.data?.message,
      );
      if (paymentStatus === "SUCCESS") {
        sendCoinPaymentSuccess(ref.pixelContext, {
          order_id: ref.orderId,
          transaction_id: ref.orderUuid,
          amount: ref.amount,
          coin_pack_id: ref.coinPackId,
          coin_quantity: ref.coinQuantity,
        });
        notifyNativeCoinPurchaseSuccess({
          purchase_kind: "one_time",
          coin_pack_id: ref.coinPackId,
          amount: ref.amount,
          currency: "INR",
          coin_quantity: ref.coinQuantity,
          order_id: ref.orderId,
          transaction_id: ref.orderUuid,
          organisation_id: ref.pixelContext.organisation_id,
        });
        clearTrackedCoinPurchase(ref);
      } else if (paymentStatus === "FAILED") {
        sendCoinPaymentFailed(ref.pixelContext, {
          failure_reason: failReason,
        });
        notifyNativeCoinPurchaseFailure({
          purchase_kind: "one_time",
          coin_pack_id: ref.coinPackId,
          amount: ref.amount,
          currency: "INR",
          coin_quantity: ref.coinQuantity,
          order_id: ref.orderId,
          transaction_id: ref.orderUuid,
          organisation_id: ref.pixelContext.organisation_id,
          failure_reason: failReason,
        });
        clearTrackedCoinPurchase(ref);
      } else if (paymentStatus === "CANCELLED") {
        clearTrackedCoinPurchase(ref);
      }
    }

    if (paymentStatus === "SUCCESS") {
      bustCoinStoreCatalogCache(organisationId, rawToken);
      refreshCoinStoreCatalog();
      refreshCoinStoreBalance();
    }

    if (paymentStatus && !coinCheckoutPollOptionsRef?.suppressPaymentStatusPopup) {
      showPaymentStatusCallback?.(paymentStatus);
    }
    return paymentStatus;
  } catch (err) {
    console.error("Failed to validate payment", err);
    return undefined;
  }
};

const pollCoinPackPaymentAfterCheckout = async (
  orderUuid: string | null | undefined,
  organisationId: string = DEFAULT_ORGANISATION_ID,
  token?: string | null,
  gateway: PaymentGateway = getPaymentGatewayFromUrl(),
) => {
  if (!orderUuid) return;

  let lastStatus: string | undefined;
  let timedOut = true;
  const customPollFlow = Boolean(
    coinCheckoutPollOptionsRef?.onAfterCheckoutPoll ||
      coinCheckoutPollOptionsRef?.suppressPaymentStatusPopup,
  );
  const trackedPurchase =
    lastTrackedCoinPurchaseRef?.orderUuid === String(orderUuid)
      ? lastTrackedCoinPurchaseRef
      : null;

  for (let attempt = 0; attempt < COIN_PAYMENT_POLL_MAX_ATTEMPTS; attempt++) {
    if (attempt > 0) {
      await new Promise((resolve) =>
        window.setTimeout(resolve, COIN_PAYMENT_POLL_INTERVAL_MS),
      );
    }

    const paymentStatus = await validateCoinPackPayment(
      orderUuid,
      organisationId,
      token,
      gateway,
      trackedPurchase,
    );
    lastStatus = paymentStatus;

    if (!shouldKeepPollingCoinPayment(paymentStatus)) {
      if (
        !customPollFlow &&
        trackedPurchase &&
        lastTrackedCoinPurchaseRef === trackedPurchase
      ) {
        lastTrackedCoinPurchaseRef = null;
      }
      timedOut = false;
      break;
    }
  }

  if (
    !customPollFlow &&
    trackedPurchase &&
    lastTrackedCoinPurchaseRef === trackedPurchase
  ) {
    lastTrackedCoinPurchaseRef = null;
  }

  const pollOptions = coinCheckoutPollOptionsRef;
  coinCheckoutPollOptionsRef = null;

  if (pollOptions?.onAfterCheckoutPoll) {
    await pollOptions.onAfterCheckoutPoll({ status: lastStatus, timedOut });
    return;
  }

  if (
    pollOptions?.suppressPaymentStatusPopup &&
    lastStatus &&
    !shouldKeepPollingCoinPayment(lastStatus)
  ) {
    showPaymentStatusCallback?.(lastStatus);
  } else if (timedOut && pollOptions?.suppressPaymentStatusPopup) {
    showPaymentStatusCallback?.(lastStatus ?? "PENDING");
  }
};

/** PhonePe PayPage iframe for coin purchases (see PhonePe docs). */
const launchPhonePeIframeCheckout = async (
  tokenUrl: string,
  orderUuid: string | null | undefined,
  organisationId: string = DEFAULT_ORGANISATION_ID,
  token?: string | null,
  onCheckoutClosed?: () => void,
) => {
  const onClose = () => {
    void pollCoinPackPaymentAfterCheckout(
      orderUuid,
      organisationId,
      token,
      "PhonePe",
    );
    onCheckoutClosed?.();
  };

  try {
    await loadPhonePeCheckoutScript();
  } catch (err) {
    console.error("PhonePe checkout script failed to load", err);
    onClose();
    return;
  }

  const opened = openPhonePeIframeCheckout(tokenUrl, onClose);
  if (!opened) {
    onClose();
    return;
  }

  // PhonePe SDK has no load callback — fire once the PayPage iframe loads.
  watchPaymentCheckoutIframeLoad("phonepe", () => {
    sendIframeLoaded(
      lastTrackedCoinPurchaseRef?.pixelContext ?? null,
      "phonepe",
    );
  });
};

// Easebuzz iframe checkout (primary coin purchase flow)
const launchEasebuzzCheckout = async (
  accessToken: string | null | undefined,
  orderUuid: string | null | undefined,
  organisationId: string = DEFAULT_ORGANISATION_ID,
  token?: string | null,
  onCheckoutClosed?: () => void,
) => {
  const onClose = () => {
    void pollCoinPackPaymentAfterCheckout(
      orderUuid,
      organisationId,
      token,
      "Easebuzz",
    );
    onCheckoutClosed?.();
  };

  try {
    await loadEasebuzzCheckoutScript();
    const accessKey = extractEasebuzzAccessKey(accessToken);
    const merchantKey = EASEBUZZ_KEY;
    const env = EASEBUZZ_ENV;

    if (!accessKey) {
      console.warn("Missing Easebuzz access key in payment response", {
        accessToken,
      });
      onClose();
      return;
    }
    if (!merchantKey) {
      console.warn("Missing Easebuzz merchant key (set VITE_EASEBUZZ_KEY)");
      onClose();
      return;
    }

    const EasebuzzCheckout = window.EasebuzzCheckout;
    if (!EasebuzzCheckout) {
      throw new Error("Easebuzz checkout script not loaded");
    }
    const easebuzzCheckout = new EasebuzzCheckout(merchantKey, env);
    const options = {
      access_key: accessKey,
      onResponse: onClose,
      theme: "#123456",
    };
    easebuzzCheckout.initiatePayment(options);

    // Easebuzz SDK has no load callback — fire once the checkout iframe loads.
    watchPaymentCheckoutIframeLoad("easebuzz", () => {
      sendIframeLoaded(
        lastTrackedCoinPurchaseRef?.pixelContext ?? null,
        "easebuzz",
      );
    });
  } catch (err) {
    console.error("Error occurred in Easebuzz checkout", err);
    onClose();
  }
};

// Combined helper to create order and immediately initiate payment
export const createOrderAndInitiatePayment = async (
  coinPackId: number | string,
  token?: string | null,
  options?: CreateOrderPixelOptions,
  organisationId: string = DEFAULT_ORGANISATION_ID,
): Promise<CreateOrderPaymentResult> => {
  const trackedPurchase =
    options?.trackCoinPixels &&
    options.pixelContext != null &&
    options.coinPack != null
      ? {
          pixelContext: options.pixelContext,
          coinPack: options.coinPack,
        }
      : null;
  const onCheckoutClosed = options?.onCheckoutClosed;
  const gateway = getPaymentGatewayFromUrl();
  coinCheckoutPollOptionsRef = options?.suppressPaymentStatusPopup ||
    options?.onAfterCheckoutPoll
    ? {
        suppressPaymentStatusPopup: options.suppressPaymentStatusPopup,
        onAfterCheckoutPoll: options.onAfterCheckoutPoll,
      }
    : null;

  if (trackedPurchase) {
    sendCoinPaymentInitiated(
      trackedPurchase.pixelContext,
      trackedPurchase.coinPack,
    );
  }

  const orderData = await createCoinOrder(
    coinPackId,
    token,
    organisationId,
    gateway,
  );
  const order = orderData.data;
  if (!order?.order_uuid) {
    return { checkoutLaunched: false };
  }

  if (trackedPurchase) {
    const { pixelContext, coinPack } = trackedPurchase;
    lastTrackedCoinPurchaseRef = {
      orderId: String(order.id),
      orderUuid: String(order.order_uuid),
      coinPackId: coinPack.id,
      amount: coinPack.price,
      coinQuantity: coinPack.coins,
      pixelContext,
    };
  }

  const paymentData = await initiatePayment(
    order.order_uuid,
    order.mandate_uuid ?? null,
    token,
    organisationId,
  );
  const payment = paymentData.data;
  if (gateway === "PhonePe") {
    const tokenUrl = payment?.access_token;
    if (!tokenUrl) {
      return { order, payment, checkoutLaunched: false };
    }
    await launchPhonePeIframeCheckout(
      appendPhonePeChromeWVParam(tokenUrl),
      order.order_uuid,
      organisationId,
      token,
      onCheckoutClosed,
    );
    return { order, payment, checkoutLaunched: true };
  }
  if (gateway === "Easebuzz") {
    await launchEasebuzzCheckout(
      payment?.access_token,
      order.order_uuid,
      organisationId,
      token,
      onCheckoutClosed,
    );
    return { order, payment, checkoutLaunched: true };
  }
  return { order, payment, checkoutLaunched: false };
};

const ZintleLogo = ({ h }: { h?: string }) => (
  <img
    src="/zintle_logo.png"
    alt="Zintle Logo"
    className={`w-auto ${h || "h-8"} object-contain`}
  />
);

const ZintleLogoSvg = ({ height = 26 }: { height?: number }) => (
  <span
    className="znw-brand"
    style={{
      height,
      gap: Math.round(height * 0.22),
      display: "inline-flex",
      alignItems: "center",
    }}
    aria-label="Zintle"
  >
    <img
      src="/zintle-mark.png"
      alt=""
      width={316}
      height={348}
      style={{ height, width: "auto", display: "block" }}
    />
    <svg
      viewBox="168 0 761 149"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      style={{ height: Math.round(height * 0.78), width: "auto", display: "block" }}
    >
    <path
      d="M247.171 100.774C246.509 101.4 246.952 102.515 247.864 102.515H308.294C310.976 102.515 312.911 105.083 312.171 107.661L305.114 132.263C304.618 133.992 303.036 135.184 301.237 135.184H179.718C176.068 135.184 174.295 130.723 176.949 128.217L261.616 48.2894C262.28 47.663 261.836 46.5477 260.924 46.5477H200.406C197.726 46.5477 195.791 43.9816 196.528 41.4046L203.592 16.7149C204.087 14.9839 205.669 13.7908 207.47 13.7908H329C332.648 13.7908 334.422 18.2481 331.772 20.7548L247.171 100.774Z"
      fill="white"
    />
    <path
      d="M326.366 135.184C323.684 135.184 321.749 132.615 322.489 130.037L355.032 16.7111C355.528 14.982 357.11 13.7908 358.909 13.7908H383.889C386.57 13.7908 388.505 16.3578 387.767 18.9351L355.306 132.261C354.811 133.992 353.229 135.184 351.429 135.184H326.366Z"
      fill="white"
    />
    <path
      d="M535.973 14.9013C535.902 14.9774 535.85 15.0689 535.822 15.1686L502.195 132.264C501.699 133.993 500.117 135.184 498.318 135.184H473.342C470.66 135.184 468.725 132.615 469.466 130.037L486.906 69.3401C487.197 68.3259 485.932 67.602 485.205 68.3671L422.934 133.928C422.173 134.73 421.116 135.184 420.01 135.184H388.822C386.14 135.184 384.205 132.615 384.945 130.037L417.487 16.7111C417.984 14.982 419.565 13.7908 421.364 13.7908H446.347C449.027 13.7908 450.962 16.3567 450.225 18.9338L432.509 80.8624C432.219 81.8768 433.484 82.5992 434.21 81.8336L497.536 15.049C498.298 14.2457 499.356 13.7908 500.463 13.7908H535.488C536.065 13.7908 536.365 14.4785 535.973 14.9013Z"
      fill="white"
    />
    <path
      d="M590.946 47.4834C591.13 46.8391 590.646 46.1974 589.976 46.1974H551.294C548.614 46.1974 546.679 43.6313 547.416 41.0543L554.48 16.3646C554.975 14.6336 556.557 13.4404 558.358 13.4404H674.163C676.843 13.4404 678.778 16.0065 678.041 18.5835L670.977 43.2732C670.482 45.0042 668.9 46.1974 667.099 46.1974H625.531C625.081 46.1974 624.686 46.4951 624.562 46.9272L600.036 132.265C599.539 133.993 597.958 135.184 596.159 135.184H571.178C568.497 135.184 566.562 132.617 567.3 130.04L590.946 47.4834Z"
      fill="white"
    />
    <path
      d="M704.954 99.9431C704.586 101.232 705.553 102.515 706.893 102.515H774.714C777.396 102.515 779.331 105.083 778.591 107.661L771.534 132.263C771.038 133.992 769.456 135.184 767.656 135.184H666.744C664.062 135.184 662.127 132.615 662.867 130.038L695.497 16.3611C695.994 14.6319 697.575 13.4404 699.374 13.4404H724.356C727.037 13.4404 728.971 16.0066 728.234 18.5837L704.954 99.9431Z"
      fill="white"
    />
    <path
      d="M818.825 16.3611C819.321 14.6319 820.903 13.4404 822.702 13.4404H923.532C926.213 13.4404 928.148 16.0065 927.41 18.5835L920.347 43.2732C919.852 45.0042 918.269 46.1974 916.469 46.1974H845.177C844.279 46.1974 843.489 46.7906 843.24 47.6527L840.905 55.7058C840.531 56.9959 841.499 58.2841 842.842 58.2841H910.657C913.338 58.2841 915.273 60.8502 914.535 63.4272L907.472 88.1169C906.977 89.8479 905.394 91.0411 903.594 91.0411H832.312C831.41 91.0411 830.617 91.6409 830.371 92.5097L828.27 99.9497C827.907 101.237 828.874 102.515 830.211 102.515H898.041C900.723 102.515 902.658 105.083 901.918 107.661L894.861 132.263C894.365 133.992 892.783 135.184 890.984 135.184H790.071C787.389 135.184 785.454 132.615 786.194 130.038L818.825 16.3611Z"
      fill="white"
    />
    </svg>
  </span>
);

const GooglePlayIcon = ({ size = "sm" }: { size?: "sm" | "lg" }) => {
  const px = size === "lg" ? 28 : 22;
  return (
    <img
      src="/playstore.png"
      alt=""
      width={px}
      height={px}
      className="znw-gplay-mark"
      style={{ width: px, height: px }}
    />
  );
};

// --- Components ---

const AccountPhone = ({ organisationId }: { organisationId: string }) => {
  const contact = getLoginContactForOrganisation(organisationId);
  const [masked, setMasked] = useState(() =>
    contact ? maskLoginPhone(contact.countryCode, contact.phone) : "",
  );

  useEffect(() => {
    if (masked) return;
    const token = getJwtFromStorage(organisationId);
    if (!token) return;
    const controller = new AbortController();
    fetchUserDetails(token, organisationId, controller.signal)
      .then((details) => {
        const phone =
          details.phone_number != null ? String(details.phone_number) : "";
        const code =
          details.country_code != null ? String(details.country_code) : "91";
        const next = maskLoginPhone(code, phone);
        if (next) setMasked(next);
      })
      .catch(() => {});
    return () => controller.abort();
  }, [organisationId, masked]);

  if (!masked) return null;
  return <div className="ph">{masked}</div>;
};

const scrollBehavior = (): ScrollBehavior =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ? "auto"
    : "smooth";

const Header = ({
  setShowLogin,
  setShowCoins,
  isLoggedIn,
  onLogout,
  organisationId = DEFAULT_ORGANISATION_ID,
}: {
  setShowLogin: (v: boolean) => void;
  setShowCoins: (v: boolean) => void;
  isLoggedIn?: boolean;
  onLogout?: () => void;
  organisationId?: string;
}) => {
  const navigate = useNavigate();
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const [navOpen, setNavOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  // Close dropdown when clicking outside
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  useEffect(() => {
    if (!navOpen) return;
    const mq = window.matchMedia("(max-width: 1120px)");
    if (!mq.matches) return;
    const menu = document.getElementById("navLinks");
    const blockScroll = (event: Event) => {
      if (menu && event.target instanceof Node && menu.contains(event.target)) return;
      event.preventDefault();
    };
    document.addEventListener("touchmove", blockScroll, { passive: false });
    document.addEventListener("wheel", blockScroll, { passive: false });
    const onViewport = () => {
      if (!mq.matches) setNavOpen(false);
    };
    mq.addEventListener("change", onViewport);
    return () => {
      document.removeEventListener("touchmove", blockScroll);
      document.removeEventListener("wheel", blockScroll);
      mq.removeEventListener("change", onViewport);
    };
  }, [navOpen]);

  useEffect(() => {
    setNavOpen(false);
  }, [location.pathname, location.hash]);

  useEffect(() => {
    if (!navOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setNavOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [navOpen]);

  const closeNav = () => setNavOpen(false);

  const navTo = (destination: string) => {
    closeNav();
    if (destination === "explore") {
      if (location.pathname === "/" && location.hash === "#explore") {
        document.getElementById("explore")?.scrollIntoView({
          behavior: scrollBehavior(),
          block: "start",
        });
        return;
      }
      navigate({ pathname: "/", hash: "explore" });
      return;
    }
    if (destination === "pricing") {
      navigate("/pricing");
      window.scrollTo({ top: 0, behavior: scrollBehavior() });
      return;
    }
    if (destination === "home") {
      navigate("/");
      window.scrollTo({ top: 0, behavior: scrollBehavior() });
      return;
    }
    navigate("/" + destination);
    window.scrollTo({ top: 0, behavior: scrollBehavior() });
  };

  const isActive = (dest: string) => {
    if (dest === "home")
      return location.pathname === "/" && location.hash === "";
    if (dest === "explore")
      return location.pathname === "/" && location.hash === "#explore";
    if (dest === "pricing") return location.pathname === "/pricing";
    return location.pathname === "/" + dest;
  };

  return (
    <nav className="znw-nav">
      <div className="znw-wrap znw-nav-in">
        <button
          onClick={() => navTo("home")}
          className="znw-logo-link"
          aria-label="Zintle home"
          style={{
            background: "none",
            border: "none",
            cursor: "pointer",
            padding: 0,
          }}
        >
          <ZintleLogoSvg height={24} />
        </button>

        <div className={`znw-nav-links${navOpen ? " open" : ""}`} id="navLinks">
          <button
            className={`znw-navbtn${isActive("home") ? " active" : ""}`}
            onClick={() => navTo("home")}
          >
            Home
          </button>
          <button
            className={`znw-navbtn${isActive("explore") ? " active" : ""}`}
            onClick={() => navTo("explore")}
          >
            Personas
          </button>
          <button
            className={`znw-navbtn${isActive("about") ? " active" : ""}`}
            onClick={() => navTo("about")}
          >
            About Us
          </button>
          <button
            className={`znw-navbtn${isActive("pricing") ? " active" : ""}`}
            onClick={() => navTo("pricing")}
          >
            Pricing
          </button>
          <button
            className={`znw-navbtn${isActive("creators") ? " active" : ""}`}
            onClick={() => navTo("creators")}
          >
            For Creators
          </button>
          <button
            className={`znw-navbtn${isActive("safety") ? " active" : ""}`}
            onClick={() => navTo("safety")}
          >
            Safety
          </button>

          <a
            href="https://play.google.com/store/apps/details?id=ai.zintle"
            target="_blank"
            rel="noopener noreferrer"
            className="znw-gplay znw-gplay-menu"
            aria-label="Get it on Google Play"
          >
            <GooglePlayIcon />
            <span className="gp-txt">
              <small>GET IT ON</small>
              <strong>Google Play</strong>
            </span>
          </a>
        </div>

        <div className="znw-head-actions">
          {!isLoggedIn ? (
            <>
              <button
                className="znw-login-btn"
                onClick={() => {
                  closeNav();
                  setShowLogin(true);
                }}
              >
                <svg
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4" />
                  <polyline points="10 17 15 12 10 7" />
                  <line x1="15" y1="12" x2="3" y2="12" />
                </svg>
                Log in
              </button>
              <button
                className="znw-user-pill znw-login-mob"
                aria-label="Log in"
                onClick={() => {
                  closeNav();
                  setMenuOpen(false);
                  setShowLogin(true);
                }}
              >
                <svg
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="#fff"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                  <circle cx="12" cy="7" r="4" />
                </svg>
              </button>
            </>
          ) : (
            <div className="znw-user-wrap" ref={menuRef}>
              <button
                className="znw-user-pill"
                onClick={() => {
                  setNavOpen(false);
                  setMenuOpen((o) => !o);
                }}
                aria-label="Account menu"
                aria-expanded={menuOpen}
              >
                <svg
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="#fff"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                  <circle cx="12" cy="7" r="4" />
                </svg>
              </button>
              <div className={`znw-user-menu${menuOpen ? " open" : ""}`}>
                <div className="znw-user-mhead">
                  <div className="mn">Account</div>
                  <AccountPhone organisationId={organisationId} />
                </div>
                <button
                  className="znw-user-mitem danger"
                  onClick={() => {
                    setMenuOpen(false);
                    onLogout?.();
                  }}
                >
                  <svg
                    width="16"
                    height="16"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                    <polyline points="16 17 21 12 16 7" />
                    <line x1="21" y1="12" x2="9" y2="12" />
                  </svg>
                  Log out
                </button>
              </div>
            </div>
          )}
        <button
          className="znw-menu-btn"
          aria-label={navOpen ? "Close menu" : "Menu"}
          aria-expanded={navOpen}
          aria-controls="navLinks"
          onClick={() => {
            setMenuOpen(false);
            setNavOpen((open) => !open);
          }}
        >
          <svg
            width="26"
            height="26"
            viewBox="0 0 24 24"
            fill="none"
            stroke="#fff"
            strokeWidth="2"
            strokeLinecap="round"
          >
            {navOpen ? (
              <>
                <line x1="5" y1="5" x2="19" y2="19" />
                <line x1="19" y1="5" x2="5" y2="19" />
              </>
            ) : (
              <>
                <line x1="3" y1="6" x2="21" y2="6" />
                <line x1="3" y1="12" x2="21" y2="12" />
                <line x1="3" y1="18" x2="21" y2="18" />
              </>
            )}
          </svg>
        </button>
        <a
          href="https://play.google.com/store/apps/details?id=ai.zintle"
          target="_blank"
          rel="noopener noreferrer"
          className="znw-gplay znw-gplay-bar"
          aria-label="Get it on Google Play"
        >
          <GooglePlayIcon />
          <span className="gp-txt">
            <small>GET IT ON</small>
            <strong>Google Play</strong>
          </span>
        </a>
        </div>
      </div>
    </nav>
  );
};

const HERO_SHOT = "/hero-app.webp";

const PhoneMockup = () => (
  <div className="znw-phone-stage">
    <img
      className="znw-hero-shot"
      src={HERO_SHOT}
      alt="The Zintle app, open on Explore with live AI personas"
      width={597}
      height={1024}
      decoding="async"
      fetchPriority="high"
    />
  </div>
);

const RunningCount = ({ count }: { count: number }) => {
  const finalLabel = formatPublicCount(count);
  const [label, setLabel] = useState(() =>
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
      ? finalLabel
      : "0",
  );

  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce || count <= 0) {
      setLabel(finalLabel);
      return;
    }
    const start = performance.now();
    const duration = 1300;
    let frame = 0;
    let last = "";
    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / duration);
      const eased = 1 - (1 - progress) ** 3;
      const shown = progress === 1 ? count : Math.floor(count * eased);
      const next = formatPublicCount(shown);
      if (next !== last) {
        last = next;
        setLabel(next);
      }
      if (progress < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [count, finalLabel]);

  return (
    <span className="n grad-text" aria-label={finalLabel}>
      <span aria-hidden="true">{label}</span>
    </span>
  );
};

const useZintlePublicStats = () => {
  const [stats, setStats] = useState<ZintlePublicStats | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    fetch(zintleStatsUrl(HOST), { signal: controller.signal, credentials: "omit" })
      .then(async (response) => {
        if (!response.ok) return;
        const parsed = parsePublicStats(await response.json());
        if (parsed) setStats(parsed);
      })
      .catch(() => {});
    return () => controller.abort();
  }, []);
  return stats;
};

const HeroStatCards = ({ stats }: { stats: ZintlePublicStats | null }) => {
  if (!stats) return null;
  const items = [
    { count: stats.conversations, label: "conversations" },
    { count: stats.people, label: "people" },
  ].flatMap((item) =>
    item.count != null && formatPublicCount(item.count)
      ? [{ count: item.count, label: item.label }]
      : [],
  );
  if (items.length === 0) return null;
  const asOf = formatStatsAsOf(stats.asOf);
  return (
    <div className="znw-hero-stats" title={asOf ? `Through ${asOf}` : undefined}>
      {items.map(({ count, label }) => (
        <div key={label} className="znw-hero-stat">
          <RunningCount count={count} />
          <span className="l">{label}</span>
        </div>
      ))}
    </div>
  );
};

const Hero = ({
  setShowLogin,
  stats,
}: {
  setShowLogin: (v: boolean) => void;
  setShowCoins: (v: boolean) => void;
  stats: ZintlePublicStats | null;
}) => (
  <header className="znw-hero-wrap">
    <div className="znw-wrap znw-hero-grid">
      <div className="hero-copy">
        <div className="znw-eyebrow">
          <span className="dot" />
          &nbsp;Astrology · Companions · Stories · Wellness · Career
        </div>
        <h1 className="znw-hero-title">
          AI personas who
          <br />
          <span className="grad-text">actually get you.</span>
        </h1>
        <p className="znw-hero-sub">
          Your astrologer, your storyteller, your late-night friend. Trained
          like professionals, always in your language, and they remember you.
        </p>
        <p className="znw-hero-hinglish">
          &quot;Aaj ka horoscope?&quot; · &quot;Ek kahani sunao?&quot; ·
          &quot;Koi sun raha hai?&quot;
        </p>
        <div className="znw-hero-cta">
          <button
            className="pill pill-grad"
            style={{ height: 54, padding: "0 30px", fontSize: 15 }}
            onClick={() => setShowLogin(true)}
          >
            Start your first chat
          </button>
          <a
            href="https://play.google.com/store/apps/details?id=ai.zintle"
            target="_blank"
            rel="noopener noreferrer"
            className="znw-gplay lg"
            aria-label="Get it on Google Play"
          >
            <GooglePlayIcon size="lg" />
            <span className="gp-txt">
              <small>GET IT ON</small>
              <strong>Google Play</strong>
            </span>
            </a>
        </div>
        <HeroStatCards stats={stats} />
      </div>
      <PhoneMockup />
    </div>
  </header>
);

const TrustStrip = ({ stats }: { stats: ZintlePublicStats | null }) => {
  const personas =
    stats?.livePersonas != null ? formatPublicCount(stats.livePersonas) : "";
  return (
    <div className="znw-wrap znw-trust-strip">
      <div className="znw-trust">
        <div className="znw-stat">
          <span className="big">Trained</span>
          <span className="lbl">Skill-trained personas, not generic chatbots</span>
        </div>
        <div className="znw-stat">
          <span className="big">24×7</span>
          <span className="lbl">Judgement-free, any hour</span>
        </div>
        <div className="znw-stat">
          <span className="big">Remembers</span>
          <span className="lbl">Picks up where you left off</span>
        </div>
        <div className="znw-stat">
          <span className="big">₹2</span>
          <span className="lbl">trial to start</span>
        </div>
        <div className="znw-stat">
          <span className="big">Your language</span>
          <span className="lbl">Hindi, English and Hinglish, with more coming</span>
        </div>
        {personas && (
          <div className="znw-stat">
            <span className="big">{personas}</span>
            <span className="lbl">personas to talk to</span>
          </div>
        )}
      </div>
    </div>
  );
};

const HomeLead = ({
  setShowLogin,
  setShowCoins,
}: {
  setShowLogin: (v: boolean) => void;
  setShowCoins: (v: boolean) => void;
}) => {
  const stats = useZintlePublicStats();
  return (
    <>
      <Hero
        setShowLogin={setShowLogin}
        setShowCoins={setShowCoins}
        stats={stats}
      />
      <TrustStrip stats={stats} />
    </>
  );
};

const ExploreSection = () => (
  <section id="explore" className="znw-explore">
    <div className="znw-wrap">
      <div className="znw-sec-head">
        <div className="znw-sec-tag grad-text">One app, many personas</div>
        <h2 className="znw-sec-title">Someone for every part of life</h2>
        <p className="znw-sec-sub">
          Pick the persona who fits what&apos;s on your mind today.
        </p>
      </div>
      <div className="znw-vgrid">
        {[
          ["🔮", "Astrology & Kundli", "Meet Reva, Vedic astrologer"],
          ["🃏", "Tarot & Numerology", "Meet Aisha, tarot reader"],
          ["📖", "Stories & Audio Drama", "Meet Ruhi, storyteller"],
          ["🧘", "Wellness & Fitness", "Meet Disha, wellness coach"],
          ["🚀", "Career & Coaching", "Plan your next move"],
          ["☕", "Friendship & Gossip", "Someone to share your day with"],
          ["💞", "Relationships", "Talk it through, without judgement"],
          ["✨", "& new personas", "Added every month"],
        ].map(([emoji, title, caption]) => (
          <div key={title} className="znw-vcard">
            <div className="znw-vemoji">{emoji}</div>
            <h3>{title}</h3>
            <p>{caption}</p>
          </div>
        ))}
      </div>
    </div>
  </section>
);

const HowItWorks = () => (
  <section id="how" className="znw-how">
    <div className="znw-wrap">
      <div className="znw-sec-head">
        <div className="znw-sec-tag grad-text">How Zintle works</div>
        <h2 className="znw-sec-title">
          From "I have a question" to "I feel better" — in a minute
        </h2>
      </div>
      <div className="znw-steps-row">
        {[
          [
            "1",
            "Sign up in seconds",
            "Phone number and OTP. Pick your language.",
          ],
          ["2", "Meet your persona", "Browse by topic, language and vibe."],
          [
            "3",
            "Talk it out",
            "Chat, voice notes and photos, in Hindi, English or Hinglish.",
          ],
          [
            "4",
            "Pay as you go",
            "Start with a ₹2 trial. Top up with UPI, or go PRO.",
          ],
        ].map(([n, h, p]) => (
          <div key={n} className="znw-how-step">
            <div className="n">{n}</div>
            <h4>{h}</h4>
            <p>{p}</p>
          </div>
        ))}
      </div>
    </div>
  </section>
);

const TrainedSection = () => (
  <section id="trained" className="znw-why">
    <div className="znw-wrap">
      <div className="znw-sec-head">
        <div className="znw-sec-tag grad-text">The Zintle difference</div>
        <h2 className="znw-sec-title">
          Every persona is trained, not just prompted.
        </h2>
        <p className="znw-sec-sub">
          Behind every Zintle persona is a skill pack, built by our creative AI
          architects and improved with every conversation.
        </p>
      </div>
      <div className="znw-feat3">
        <div className="znw-ftile">
          <div className="znw-vemoji">🎓</div>
          <h4>Skills, not scripts</h4>
          <p>
            Each persona has a craft, from reading a kundli to telling a
            cliffhanger, and gets better at it over time.
          </p>
        </div>
        <div className="znw-ftile">
          <div className="znw-vemoji">🌱</div>
          <h4>Relationships that grow</h4>
          <p>
            Conversations build week by week. Your persona remembers your story
            and picks up the thread.
          </p>
        </div>
        <div className="znw-ftile">
          <div className="znw-vemoji">✅</div>
          <h4>Quality checked by people</h4>
          <p>
            Every skill update is reviewed and tested before it reaches you.
          </p>
        </div>
      </div>
    </div>
  </section>
);

const CreatorTeaser = () => (
  <section id="creators-teaser" className="znw-safety-sec">
    <div className="znw-wrap">
      <div className="znw-safety-box znw-creator-band">
        <div>
          <div className="znw-sec-tag grad-text">For creators</div>
          <h2 className="znw-sec-title">
            Your digital self, working for you.
          </h2>
          <p className="znw-sec-sub" style={{ marginTop: 8, textAlign: "left" }}>
            Your audience wants a reply. Zintle builds a persona with your face,
            your voice and your point of view, so you can answer thousands of
            fans at once and earn from every conversation.
          </p>
          <Link
            to="/creators"
            className="pill pill-grad"
            style={{
              height: 50,
              padding: "0 28px",
              fontSize: 15,
              display: "inline-flex",
              alignItems: "center",
              marginTop: 18,
            }}
          >
            Join the creator waitlist
          </Link>
        </div>
        <ul className="znw-creator-list">
          <li>
            <span className="znw-ck">✓</span> You bring your face, voice and
            audience
          </li>
          <li>
            <span className="znw-ck">✓</span> We build, run and monetise your
            persona
          </li>
          <li>
            <span className="znw-ck">✓</span> You approve everything before
            launch
          </li>
          <li>
            <span className="znw-ck">✓</span> Always labelled AI, always your
            rules
          </li>
        </ul>
      </div>
    </div>
  </section>
);

const WhyDifferent = () => (
  <section className="znw-why">
    <div className="znw-wrap">
      <div className="znw-sec-head">
        <div className="znw-sec-tag grad-text">Why it feels different</div>
        <h2 className="znw-sec-title">
          Not quick answers. Real understanding.
        </h2>
        <p className="znw-sec-sub">
          Most apps hand you a one-line horoscope or a canned reply. Zintle
          personas listen, remember your story and stay with you as long as you
          need.
        </p>
      </div>
      <div className="znw-feat3">
        <div className="znw-ftile">
          <div className="znw-vemoji">💬</div>
          <h4>Remembers you</h4>
          <p>
            Knows your situation and picks up right where you left off — no
            re-explaining every time.
          </p>
        </div>
        <div className="znw-ftile">
          <div className="znw-vemoji">🎯</div>
          <h4>Goes deeper</h4>
          <p>
            Asks the follow-up question, sees the real worry, and talks it
            through — not just a one-line reply.
          </p>
        </div>
        <div className="znw-ftile">
          <div className="znw-vemoji">🤍</div>
          <h4>Always there</h4>
          <p>
            Warm, patient and judgement-free, in your language, at 2pm or 2am.
          </p>
        </div>
      </div>
      <div className="znw-usecases">
        <div className="znw-uc-label">
          Conversations that actually go somewhere
        </div>
        <div className="znw-uc-grid">
          <div className="znw-uc-card">
            <div className="znw-uc-tag">🔮 Reva · Astrology</div>
            <div className="znw-bubble in">
              &quot;Mangal dosha hai kya meri kundli mein? Shaadi ko lekar
              tension hai.&quot;
            </div>
            <div className="znw-bubble out">
              Chaliye, aapki birth details se dekhte hain. Main samjhaati hoon
              iska asli matlab, bina dar ke.
            </div>
            <div className="znw-uc-foot">Calm, no fear-mongering</div>
          </div>
          <div className="znw-uc-card">
            <div className="znw-uc-tag">🌙 Ruhi · Stories</div>
            <div className="znw-bubble in">
              &quot;Can&apos;t sleep. Tell me something?&quot;
            </div>
            <div className="znw-bubble out">
              I&apos;ve got just the one. A train, a stranger, and a letter that
              was never meant to be opened. Ready?
            </div>
            <div className="znw-uc-foot">Episodic stories, voice notes</div>
          </div>
          <div className="znw-uc-card">
            <div className="znw-uc-tag">🧘 Disha · Wellness</div>
            <div className="znw-bubble in">
              &quot;Skipped my workout again this week.&quot;
            </div>
            <div className="znw-bubble out">
              No guilt. Let&apos;s set one 15-minute win for tomorrow morning.
              What time works?
            </div>
            <div className="znw-uc-foot">Small steps, real accountability</div>
          </div>
          <div className="znw-uc-card">
            <div className="znw-uc-tag">🚀 Career</div>
            <div className="znw-bubble in">
              &quot;Interview tomorrow and I&apos;m panicking.&quot;
            </div>
            <div className="znw-bubble out">
              Let&apos;s do a quick mock round now. I&apos;ll play the
              interviewer, and we&apos;ll fix the shaky bits.
            </div>
            <div className="znw-uc-foot">Practice before the real thing</div>
          </div>
        </div>
      </div>
    </div>
  </section>
);

const CoinStore = ({
  onClose,
  initialStep = "store",
  coinPacks,
  organisationId = DEFAULT_ORGANISATION_ID,
}: {
  onClose: () => void;
  initialStep?: "store" | "login";
  coinPacks: CoinStorePack[];
  organisationId?: string;
}) => {
  const navigate = useNavigate();
  const isBiffle = isBiffleOrganisationId(organisationId);
  const abandonCampaignRedirectAndClose = () => {
    sessionStorage.removeItem(ZINTLE_POST_LOGIN_REDIRECT_KEY);
    void settlePaywallBackStops(false).finally(onClose);
  };
  const [step, setStep] = useState<"store" | "login" | "success">(initialStep);
  const [selectedPack, setSelectedPack] = useState<CoinStorePack | null>(null);
  const isLoggedIn = !!getJwtFromStorage(organisationId);
  const packs = coinPacks;

  const isCampaignLoginFlow = isCampaignPostLoginRedirect(
    sessionStorage.getItem(ZINTLE_POST_LOGIN_REDIRECT_KEY),
  );

  if (step === "login") {
    return (
      <PhoneOtpLoginScreen
        isBiffle={isBiffle}
        organisationId={organisationId}
        isCampaignFlow={isCampaignLoginFlow}
        onClose={abandonCampaignRedirectAndClose}
        onSuccess={() => {
          void (async () => {
            const pendingRaw = sessionStorage.getItem(
              ZINTLE_POST_LOGIN_REDIRECT_KEY,
            );
            sessionStorage.removeItem(ZINTLE_POST_LOGIN_REDIRECT_KEY);
            const pending = pendingRaw
              ? canonicalizeWebCallPostLoginPath(pendingRaw)
              : null;
            if (!pending?.startsWith("/")) {
              await settlePaywallBackStops(false);
              onClose();
              return;
            }

            const jwt = getJwtFromStorage(organisationId);

            if (pending.startsWith("/campaign/call") && jwt) {
              const authToken = headerSafeToken(jwt);
              if (authToken) {
                try {
                  const dest = await webCallPathAfterLogin({
                    pendingPath: pending,
                    organisationId,
                    authToken,
                  });
                  await settlePaywallBackStops(
                    destinationKeepsPaywallBackStops(dest),
                  );
                  navigate(dest, { replace: true });
                  onClose();
                  return;
                } catch {
                  /* fall through to pending path */
                }
              }
              await settlePaywallBackStops(
                destinationKeepsPaywallBackStops(pending),
              );
              navigate(pending, { replace: true });
              onClose();
              return;
            }

            // Login saved the JWT in storage. Trackers can read the URL, so
            // the next page takes the token from storage instead.
            const dest = pending;
            const replace = dest.startsWith("/campaign/call");

            if (isCampaignLoginFlow && jwt) {
              const authToken = headerSafeToken(jwt);
              if (!authToken) {
                navigate(dest, { replace });
                onClose();
                return;
              }
              if (organisationId && isBiffleOrganisationId(organisationId)) {
                try {
                  const details = await fetchUserDetails(
                    authToken,
                    organisationId,
                  );
                  if (!firstActiveLanguageCode(details)) {
                    if (isCampaignTamilLanguageFlag(pending)) {
                      await updateUserLanguages(
                        authToken,
                        organisationId,
                        CAMPAIGN_TAMIL_LANGUAGE_CODE,
                      );
                    } else if (!isCampaignLanguagePickerFlow(pending)) {
                      await updateUserLanguages(
                        authToken,
                        organisationId,
                        CAMPAIGN_HINDI_LANGUAGE_CODE,
                      );
                    }
                  }
                } catch (err) {
                  console.error(
                    "[Campaign] Failed to save selected language",
                    err,
                  );
                }
              }
              await navigateAfterCampaignLoginGate({
                checkoutPath: dest,
                token: authToken,
                organisationId,
                navigate,
                languageSearchQuery: pending.includes("?")
                  ? pending.slice(pending.indexOf("?"))
                  : "",
              });
              onClose();
              return;
            }

            navigate(dest, { replace });
            onClose();
          })();
        }}
      />
    );
  }

  const handleBuy = async (pack: CoinStorePack) => {
    setSelectedPack(pack);
    if (!isLoggedIn) {
      setStep("login");
      return;
    }
    if (pack?.id) {
      try {
        await createOrderAndInitiatePayment(
          pack.id,
          undefined,
          undefined,
          organisationId,
        );
        abandonCampaignRedirectAndClose();
      } catch (e) {
        console.error("Failed to create coin order from CoinStore", e);
      }
    }
  };

  return (
    <div
      className={`fixed inset-0 z-[100] flex animate-fade-in overflow-y-auto overscroll-contain items-center justify-center p-4 ${isBiffle ? "bg-slate-900/70 backdrop-blur-sm" : "bg-black/80 backdrop-blur-sm"}`}
    >
      <div
        className={`w-full shrink-0 max-w-5xl max-h-[90vh] rounded-3xl shadow-2xl overflow-hidden relative flex flex-col my-auto ${isBiffle ? "bg-white border border-gray-200" : "bg-brand-surface border border-white/10"}`}
      >
        <button
          onClick={abandonCampaignRedirectAndClose}
          className={`absolute top-5 right-5 w-10 h-10 rounded-full flex items-center justify-center transition-all z-10 shadow-lg border ${isBiffle ? "bg-gray-100 hover:bg-gray-200 text-gray-700 border-gray-200 hover:text-red-600" : "bg-white/10 hover:bg-white/20 text-white hover:text-red-400 border-white/20"}`}
          aria-label="Close"
        >
          <CloseIcon className="h-5 w-5" />
        </button>
        <div className="p-6 md:p-8 overflow-y-auto flex-1 pb-8">
          {step === "store" && (
            <div className="animate-fade-in">
              <div className="text-center mb-8">
                <div className="mb-4 inline-flex items-center justify-center rounded-full bg-brand-gold/10 p-4 text-3xl leading-none">
                  <ZintleCoinIcon className={COIN_ICON_CLASS} />
                </div>
                <h3 className="text-3xl font-bold text-white mb-2">
                  Recharge Wallet
                </h3>
                <p className="text-brand-muted text-sm">1 Coin = ₹1 (approx)</p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 mb-6 pt-4">
                {packs.map((p, i) => (
                  <div
                    key={i}
                    className={`relative p-6 rounded-2xl ${p.color} cursor-pointer hover:scale-105 hover:shadow-lg transition-all border border-white/10 overflow-visible`}
                    onClick={() => handleBuy(p)}
                  >
                    {p.tag && (
                      <span className="absolute -top-3 left-1/2 -translate-x-1/2 bg-brand-primary text-white text-xs font-bold px-3 py-1 rounded-full whitespace-nowrap shadow-md z-10">
                        {p.tag}
                      </span>
                    )}
                    <div className="text-center pt-2">
                      <p className="text-3xl font-bold text-white mb-2">
                        {p.coins}
                      </p>
                      <p className="text-sm text-brand-muted mb-4 font-medium">
                        Coins
                      </p>
                      <button className="bg-white text-brand-bg text-sm font-bold py-2.5 px-6 rounded-full w-full hover:bg-gray-100 transition-colors shadow-md">
                        ₹{p.price}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
              <p className="text-center text-sm text-brand-muted flex items-center justify-center gap-2 pt-4 border-t border-white/10">
                <ShieldIcon className="h-4 w-4" /> 100% Secure
                Payment
              </p>
            </div>
          )}
          {step === "success" && (
            <div className="text-center py-8 animate-fade-in">
              <div className="w-20 h-20 bg-green-500/20 text-green-500 rounded-full flex items-center justify-center mx-auto mb-6">
                <CheckIcon className="h-10 w-10" />
              </div>
              <h3 className="text-2xl font-bold text-white mb-2">
                Payment Successful!
              </h3>
              <p className="text-brand-muted mb-8">
                Your {selectedPack ? creditedCoinCount(selectedPack) : 0} coins have been added to your wallet.
              </p>
              <button
                type="button"
                onClick={abandonCampaignRedirectAndClose}
                className="bg-white/10 hover:bg-white/20 text-white font-bold py-3 px-8 rounded-xl transition-all"
              >
                Start Exploring
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

const CoinSection = ({
  setShowCoins,
  setShowLogin,
  coinPacks,
  organisationId = DEFAULT_ORGANISATION_ID,
  showIntro = true,
}: {
  setShowCoins: (v: boolean) => void;
  setShowLogin: (v: boolean) => void;
  coinPacks: CoinStorePack[];
  organisationId?: string;
  showIntro?: boolean;
}) => {
  const isLoggedIn = !!getJwtFromStorage(organisationId);
  const smallestPackPrice = coinPacks
    .map((pkg) => pkg.price)
    .filter((price): price is number => typeof price === "number" && Number.isFinite(price))
    .reduce<number | null>((min, price) => (min == null || price < min ? price : min), null);
  const homepagePacks = [...coinPacks]
    .slice(0, 6)
    .sort((a, b) => {
      const byCoins = packCardFigures(a).coins - packCardFigures(b).coins;
      if (byCoins !== 0) return byCoins;
      return (a.price ?? 0) - (b.price ?? 0);
    });

  const handleRechargeClick = async (pkg: CoinStorePack) => {
    // If user is logged out, open login popup instead of creating order
    if (!isLoggedIn) {
      setShowLogin(true);
      setShowCoins(true);
      return;
    }

    if (!pkg?.id) {
      console.warn("No coin_pack_id available for package", pkg);
      return;
    }
    try {
      await createOrderAndInitiatePayment(
        pkg.id,
        undefined,
        undefined,
        organisationId,
      );
    } catch (e) {
      console.error("Failed to create coin order from CoinSection", e);
    }
  };

  return (
    <section id="pricing" className={`znw-pricing${showIntro ? "" : " znw-pricing-page"}`}>
      <div className="znw-wrap">
        {showIntro && (
          <div className="znw-sec-head">
            <div className="znw-sec-tag grad-text">Simple, micro-priced</div>
            <h2 className="znw-sec-title">Pay the way India pays</h2>
            <p className="znw-sec-sub">
              No big upfront plans. Small top-ups when you need them.
            </p>
          </div>
        )}
        <div className="znw-price">
          <div className="znw-pc">
            <div className="znw-pname">Trial</div>
            <div className="znw-pamt">₹2</div>
            <div className="znw-pdesc">Meet your first persona.</div>
            <ul>
              <li>
                <span className="znw-ck">✓</span> Daily horoscope
              </li>
              <li>
                <span className="znw-ck">✓</span> Intro chats with every persona
              </li>
              <li>
                <span className="znw-ck">✓</span> Browse everything
              </li>
            </ul>
            <button
              className="pill pill-ghost"
              onClick={() => setShowLogin(true)}
            >
              Get started
            </button>
          </div>
          <div className="znw-pc feature">
            <div className="znw-ribbon">Most popular</div>
            <div className="znw-pname">Coins &amp; top-ups</div>
            <div className="znw-pamt">
              {smallestPackPrice != null ? (
                <>
                  ₹{smallestPackPrice}
                  <span> + more packs</span>
                </>
              ) : (
                <>Top-ups<span> when you need them</span></>
              )}
            </div>
            <div className="znw-pdesc">
              Pay only for the moments that matter.
            </div>
            <ul>
              <li>
                <span className="znw-ck">✓</span> Longer, deeper chats
              </li>
              <li>
                <span className="znw-ck">✓</span> Voice notes and photos
              </li>
              <li>
                <span className="znw-ck">✓</span> Send gifts
              </li>
            </ul>
            <button
              className="pill pill-grad"
              onClick={() => {
                if (isLoggedIn) {
                  setShowCoins(true);
                } else {
                  setShowLogin(true);
                  setShowCoins(true);
                }
              }}
            >
              Top up &amp; chat
            </button>
          </div>
          <div className="znw-pc">
            <div className="znw-pname">Zintle PRO</div>
            <div className="znw-pamt">
              ₹199<span>/mo &amp; up</span>
            </div>
            <div className="znw-pdesc">For your regular conversations.</div>
            <ul>
              <li>
                <span className="znw-ck">✓</span> Priority access
              </li>
              <li>
                <span className="znw-ck">✓</span> Bonus coins every month
              </li>
              <li>
                <span className="znw-ck">✓</span> Weekly and monthly plans
              </li>
            </ul>
            <button
              className="pill pill-ghost"
              onClick={() => setShowLogin(true)}
            >
              Go PRO
            </button>
          </div>
        </div>
        {coinPacks.length > 0 && (
          <div className="znw-coin-packs-row">
            <p className="znw-coin-packs-label grad-text">
              Or pick a coin pack directly:
            </p>
            <div className="znw-coin-packs">
              {homepagePacks.map((pkg) => (
                <button
                  key={pkg.id}
                  className="znw-cpk"
                  onClick={() => handleRechargeClick(pkg)}
                >
                  <ZintleCoinIcon className={COIN_ICON_CLASS} />
                  <span>{packCardFigures(pkg).coins} coins</span>
                  <strong>₹{pkg.price}</strong>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  );
};

const PricingPage = ({
  setShowCoins,
  setShowLogin,
  coinPacks,
  organisationId,
}: {
  setShowCoins: (v: boolean) => void;
  setShowLogin: (v: boolean) => void;
  coinPacks: CoinStorePack[];
  organisationId: string;
}) => (
  <>
    <header className="znw-page-header tight">
      <div className="znw-wrap znw-narrow" style={{ textAlign: "center" }}>
        <div className="znw-eyebrow">Pricing</div>
        <h1 className="znw-h1">
          Pay the way <span className="grad-text">India pays.</span>
        </h1>
        <p className="znw-lede">
          Start with a ₹2 trial. Top up with small coin packs when a
          conversation is worth more, or go PRO when Zintle is part of your
          week.
        </p>
      </div>
    </header>
    <CoinSection
      setShowCoins={setShowCoins}
      setShowLogin={setShowLogin}
      coinPacks={coinPacks}
      organisationId={organisationId}
      showIntro={false}
    />
  </>
);

// Mobile-optimized Coins Page Component
const CoinsPage = ({
  setShowCoins,
  setShowLogin,
  coinPacks,
  coinPacksLoading,
  organisationId = DEFAULT_ORGANISATION_ID,
}: {
  setShowCoins: (v: boolean) => void;
  setShowLogin: (v: boolean) => void;
  coinPacks: CoinStorePack[];
  coinPacksLoading: boolean;
  organisationId?: string;
}) => {
  const isBiffle = isBiffleOrganisationId(organisationId);
  const isCheebo = isCheeboApp(organisationId);
  const location = useLocation();
  const navigate = useNavigate();
  const searchParams = new URLSearchParams(location.search);
  const isMemberQuery = parseIsMemberQueryParam(searchParams.get("is_member"));
  const skipTrial = zintleCoinStoreSkipTrial(organisationId, location.search);
  useEffect(() => {
    rememberZintleSkipTrial(organisationId, skipTrial);
  }, [organisationId, skipTrial]);

  const pixelContext = useMemo(
    () => parseCoinPixelContext(location.search, location.pathname),
    [location.search, location.pathname],
  );

  const quickRechargeFromUrl = isQuickRechargeFromSearch(location.search);
  // Stay on this document. A route change restarts the webview and the store
  // sits on the skeleton until packs and plans load again.
  const [openedFullStore, setOpenedFullStore] = useState(false);
  const [openedCoinHistory, setOpenedCoinHistory] = useState(false);
  const quickRecharge = quickRechargeFromUrl && !openedFullStore;
  const quickRechargeSurface = useMemo(
    () => coinPurchaseSurfaceFromSearch(location.search),
    [location.search],
  );
  const quickRechargeCallContext = useMemo(
    () =>
      parseQuickRechargeCallContext(location.search, {
        defaultSessionType: isChatCoinPopupSurface(quickRechargeSurface)
          ? "chat"
          : isCallCoinPopupSurface(quickRechargeSurface)
            ? "call"
            : isBiffle
              ? "call"
              : "chat",
      }),
    [location.search, isBiffle, quickRechargeSurface],
  );
  const displayedPacks = useMemo(() => {
    if (!quickRecharge) return coinPacks;
    const micropacks = coinPacks.filter((p) => p.is_micropack);
    if (isBiffle) return coinPacks;
    // Zintle's Most Purchased card is the recommended ₹99 pack. It is not a micropack.
    const recommended = coinPacks.find(
      (pack) => !pack.is_micropack && /recommend/i.test(pack.name ?? ""),
    );
    return recommended ? [...micropacks, recommended] : micropacks;
  }, [coinPacks, quickRecharge, isBiffle]);

  // From full list so QR can feature coin_100 (non-micropack) as limited offer.
  const timerPack = useMemo(
    () => resolveTimerPack(coinPacks),
    [coinPacks],
  );
  const exclusiveDeals = useMemo(
    () =>
      displayedPacks.filter((p) => p.is_micropack && p.id !== timerPack?.id),
    [displayedPacks, timerPack],
  );
  const topPlans = useMemo(
    () =>
      displayedPacks.filter((p) => !p.is_micropack && p.id !== timerPack?.id),
    [displayedPacks, timerPack],
  );
  const storeViewedSentRef = useRef(false);
  const defaultPackSelectedRef = useRef(false);
  const quickRechargeManualSelectRef = useRef(false);
  /** Once set for in-session QR, header pack must not follow later pack taps. */
  const quickRechargeHeaderLockedRef = useRef(false);

  useEffect(() => {
    quickRechargeManualSelectRef.current = false;
    quickRechargeHeaderLockedRef.current = false;
    setQuickRechargeHeaderPack(null);
  }, [location.search]);

  // Use token from query params if available, otherwise fall back to localStorage
  const token = resolvePageAuthToken(location.search, organisationId);
  const isLoggedIn = !!token;

  const [coinBalance, setCoinBalance] = useState<number | null>(() => {
    const raw = searchParams.get("wallet_balance");
    if (raw == null || raw.trim() === "") return null;
    const n = Number(raw);
    return Number.isFinite(n) ? n : null;
  });

  const coinBalanceRequestRef = useRef(0);
  const loadCoinBalance = useCallback(
    async (auth: string, skipBoot: boolean) => {
      const request = ++coinBalanceRequestRef.current;
      if (skipBoot && typeof window !== "undefined") {
        discardBootPrefetch(window.__ZNW_WALLET);
      }
      const balance = await fetchWalletBalance({
        organisationId,
        authToken: auth,
      });
      if (request !== coinBalanceRequestRef.current || balance == null) return;
      setCoinBalance(balance);
    },
    [organisationId],
  );

  const reloadCoinBalance = useCallback(async () => {
    const auth = resolvePageAuthToken(location.search, organisationId);
    if (!auth) return;
    await loadCoinBalance(auth, true);
  }, [loadCoinBalance, location.search, organisationId]);

  useEffect(() => {
    if (!token) return;
    void loadCoinBalance(token, false);
  }, [token, organisationId, loadCoinBalance]);

  useEffect(() => {
    setCoinBalanceRefresh(() => {
      void reloadCoinBalance();
    });
    return () => setCoinBalanceRefresh(null);
  }, [reloadCoinBalance]);

  const [membershipSeed] = useState(() =>
    seedCoinStoreMembership(token, organisationId, location.search),
  );

  const [selectedPackage, setSelectedPackage] = useState<CoinStorePack | null>(
    null,
  );
  /** Pack used for QR header copy — locked after initial recommend/default; ignores later taps. */
  const [quickRechargeHeaderPack, setQuickRechargeHeaderPack] = useState<{
    coins: number;
    price: number;
  } | null>(null);
  const [isPaymentInProgress, setIsPaymentInProgress] = useState(false);
  const [pendingPurchase, setPendingPurchase] = useState<ReturnType<
    typeof pendingPurchaseFromPack
  > | null>(null);
  const paymentInProgressRef = useRef(false);
  const paymentEpochRef = useRef(0);
  // One epoch cancels every poll on unmount. Each mandate keeps its own token
  // so a weekly poll cannot abandon the trial poll that is allowed to re-enable
  // the card.
  const mandatePollEpochRef = useRef(0);
  const mandatePollTokenRef = useRef(new Map<number, number>());

  const releasePaymentLock = useCallback((epoch?: number) => {
    if (epoch != null && epoch !== paymentEpochRef.current) return;
    paymentEpochRef.current += 1;
    paymentInProgressRef.current = false;
    setIsPaymentInProgress(false);
    setPendingPurchase(null);
  }, []);

  const acquirePaymentLock = useCallback(() => {
    if (paymentInProgressRef.current) return 0;
    paymentEpochRef.current += 1;
    paymentInProgressRef.current = true;
    setIsPaymentInProgress(true);
    return paymentEpochRef.current;
  }, []);

  // Membership state — seed from session cache / is_member URL so the skeleton can skip
  const [membershipLoading, setMembershipLoading] = useState(
    membershipSeed.loading,
  );
  const [isMember, setIsMember] = useState(membershipSeed.isMember);
  const [subscriptionPlans, setSubscriptionPlans] =
    useState<CoinStoreSubscriptionPlans>(() => plansFromMembership(membershipSeed));
  // Cached eligibility can outlive the penny-drop gate. Don't paint ₹2 until
  // this document's subscription-packs response confirms it.
  const [trialOfferConfirmed, setTrialOfferConfirmed] = useState(() => {
    const seed = membershipSeed;
    // A cached non-member catalog is always revalidated. Selecting the weekly
    // plan before that response lands paints the wrong default once the trial
    // card appears, and fires the default event for the wrong pack.
    const revalidatingNonMember = !seed.loading && !seed.isMember;
    return !revalidatingNonMember;
  });
  type TrialPurchaseGate = "member" | "open" | "unknown";
  const trialPurchaseGateRef = useRef<Promise<TrialPurchaseGate> | null>(null);
  const plansForSurface = trialOfferConfirmed
    ? subscriptionPlans
    : withholdUnconfirmedTrial(subscriptionPlans);
  const {
    featuredWeeklyPlan,
    basicWeeklyPlan,
    subscriptionPlanIds,
    freeTrial,
  } = useMemo(
    () =>
      resolveCoinStoreTrialSurface({
        isMember,
        quickRecharge,
        skipTrial,
        plans: plansForSurface,
      }),
    [isMember, quickRecharge, skipTrial, plansForSurface],
  );
  const introCard = useMemo(
    () =>
      resolveStoreIntroCard({
        isMember,
        offer: plansForSurface.freeTrialOffer,
        plans: plansForSurface.plans,
      }),
    [isMember, plansForSurface],
  );

  const subscriptionRequestRef = useRef(0);
  const reloadSubscriptionPlans = useCallback(async () => {
    const auth = resolvePageAuthToken(location.search, organisationId);
    if (!auth) return;
    const request = ++subscriptionRequestRef.current;
    try {
      const plans = await fetchSubscriptionPlans(auth, organisationId);
      if (request !== subscriptionRequestRef.current) return;
      setSubscriptionPlans(plans);
      setTrialOfferConfirmed(true);
    } catch (err) {
      if (request !== subscriptionRequestRef.current || isStaleCatalogFetch(err)) {
        return;
      }
      console.error("[CoinStore] Subscription packs refresh failed:", err);
      setSubscriptionPlans((prev) => withholdUnconfirmedTrial(prev));
      setTrialOfferConfirmed(true);
    }
  }, [location.search, organisationId]);

  useEffect(() => {
    setSubscriptionPlansRefresh(() => {
      void reloadSubscriptionPlans();
    });
    return () => setSubscriptionPlansRefresh(null);
  }, [reloadSubscriptionPlans]);

  // Membership check — seed already applied; this revalidates from network / prefetch.
  useEffect(() => {
    if (!token) {
      if (typeof window !== "undefined") {
        discardBootPrefetch(window.__ZNW_USER_DETAILS);
        discardBootPrefetch(window.__ZNW_SUBSCRIPTION_PACKS);
      }
      setMembershipLoading(false);
      return;
    }

    let cancelled = false;

    const isMemberParam = isMemberQuery;
    console.log(
      "[CoinStore] is_member URL param:",
      searchParams.get("is_member"),
      "| token present:",
      !!token,
      "| orgId:",
      organisationId,
    );
    if (isMemberParam !== null) {
      const memberStatus = isMemberParam;
      console.log("[CoinStore] Using URL param is_member:", memberStatus);
      setIsMember(memberStatus);
      if (memberStatus) setSubscriptionPlans(EMPTY_COIN_STORE_PLANS);

      if (!memberStatus) {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 10000);

        fetchSubscriptionPlans(token, organisationId, controller.signal)
          .then((plans) => {
            if (cancelled) return;
            console.log("[CoinStore] Plans fetched:", {
              featuredWeeklyPlan: plans.featuredWeeklyPlan,
              basicWeeklyPlan: plans.basicWeeklyPlan,
              showInCoinstore: plans.showInCoinstore,
              showInQuickCoinstore: plans.showInQuickCoinstore,
              freeTrialEligible: plans.freeTrialOffer.eligible,
            });
            setSubscriptionPlans(plans);
            setTrialOfferConfirmed(true);
          })
          .catch((err) => {
            if (cancelled || isStaleCatalogFetch(err)) return;
            console.error(
              "[CoinStore] Plans fetch failed for non-member:",
              err,
            );
            // A stale cached offer must not stay tappable after a failed revalidation.
            setSubscriptionPlans((prev) => withholdUnconfirmedTrial(prev));
            setTrialOfferConfirmed(true);
          })
          .finally(() => {
            clearTimeout(timeout);
            if (!cancelled) setMembershipLoading(false);
          });

        return () => {
          cancelled = true;
          controller.abort();
          clearTimeout(timeout);
        };
      }

      if (typeof window !== "undefined") {
        discardBootPrefetch(window.__ZNW_USER_DETAILS);
        discardBootPrefetch(window.__ZNW_SUBSCRIPTION_PACKS);
      }
      setMembershipLoading(false);
      return;
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10000);

    syncCoinStoreMembershipState(token, organisationId, controller.signal)
      .then((state) => {
        if (cancelled) return;
        setIsMember(state.isMember);
        setSubscriptionPlans(plansFromMembership(state));
        setTrialOfferConfirmed(true);
      })
      .catch((err) => {
        if (cancelled || isStaleCatalogFetch(err)) return;
        // Membership check failed → treat as member (original fail-closed).
        // Also drop any seeded plan cards so recharge cannot hit mandate with
        // a stale weekly plan id.
        setIsMember(true);
        setSubscriptionPlans(EMPTY_COIN_STORE_PLANS);
        setTrialOfferConfirmed(true);
      })
      .finally(() => {
        clearTimeout(timeout);
        if (!cancelled) setMembershipLoading(false);
      });

    return () => {
      cancelled = true;
      controller.abort();
      clearTimeout(timeout);
    };
  }, [token, organisationId, isMemberQuery]);

  const refreshMembershipFromApi = useCallback(async () => {
    if (!token) return;
    try {
      clearCachedUserDetails(token, organisationId);
      const state = await syncCoinStoreMembershipState(token, organisationId);
      setIsMember(state.isMember);
      setSubscriptionPlans(plansFromMembership(state));
      setTrialOfferConfirmed(true);
      const resolved = resolveCoinStoreTrialSurface({
        isMember: state.isMember,
        quickRecharge,
        skipTrial,
        plans: state,
      });

      const memberPack =
        timerPack ??
        displayedPacks.find((p) => p.product_id === TIMER_COIN_PRODUCT_ID) ??
        displayedPacks[0] ??
        null;
      const trialPack = resolved.freeTrial
        ? freeTrialToStorePack(resolved.freeTrial)
        : null;
      const weeklyPack = resolved.featuredWeeklyPlan
        ? weeklyPlanToStorePack(resolved.featuredWeeklyPlan)
        : null;
      setSelectedPackage((prev) =>
        selectionAfterMembershipCheck(prev, {
          isMember: state.isMember,
          memberPack,
          trialPack,
          weeklyPack,
          goneTrialPlanId: state.freeTrialOffer.planId,
        }),
      );

      refreshCoinStoreCatalog();
    } catch (err) {
      console.error(
        "[CoinStore] Failed to refresh membership after subscription:",
        err,
      );
    }
  }, [
    token,
    organisationId,
    timerPack,
    displayedPacks,
    quickRecharge,
    skipTrial,
  ]);

  const refreshMembershipFromApiRef = useRef(refreshMembershipFromApi);
  refreshMembershipFromApiRef.current = refreshMembershipFromApi;

  const readTrialPurchaseGate = useCallback(async (): Promise<TrialPurchaseGate> => {
    if (trialPurchaseGateRef.current) return trialPurchaseGateRef.current;
    if (!token) return "unknown";
    const run = (async (): Promise<TrialPurchaseGate> => {
      try {
        if (typeof window !== "undefined") {
          discardBootPrefetch(window.__ZNW_USER_DETAILS);
        }
        clearCachedUserDetails(token, organisationId);
        const controller = new AbortController();
        const timeout = window.setTimeout(() => controller.abort(), 10000);
        try {
          const { isMember: memberNow } = await fetchMembershipStatus(
            token,
            organisationId,
            controller.signal,
          );
          if (!memberNow) return "open";
          setIsMember(true);
          setSubscriptionPlans(EMPTY_COIN_STORE_PLANS);
          setTrialOfferConfirmed(true);
          const memberPack =
            timerPack ??
            displayedPacks.find((p) => p.product_id === TIMER_COIN_PRODUCT_ID) ??
            displayedPacks[0] ??
            null;
          setSelectedPackage((prev) =>
            selectionAfterMembershipCheck(prev, {
              isMember: true,
              memberPack,
              trialPack: null,
              weeklyPack: null,
              goneTrialPlanId: null,
            }),
          );
          refreshCoinStoreCatalog();
          return "member";
        } finally {
          window.clearTimeout(timeout);
        }
      } catch (err) {
        console.error(
          "[CoinStore] Membership check before trial pay failed:",
          err,
        );
        return "unknown";
      } finally {
        trialPurchaseGateRef.current = null;
      }
    })();
    trialPurchaseGateRef.current = run;
    return run;
  }, [token, organisationId, timerPack, displayedPacks]);

  const readTrialPurchaseGateRef = useRef(readTrialPurchaseGate);
  readTrialPurchaseGateRef.current = readTrialPurchaseGate;

  useEffect(() => {
    if (freeTrial == null || isMember) return;
    const check = () => {
      if (
        typeof document !== "undefined" &&
        document.visibilityState === "hidden"
      ) {
        return;
      }
      void readTrialPurchaseGateRef.current();
    };
    check();
    document.addEventListener("visibilitychange", check);
    window.addEventListener("pageshow", check);
    return () => {
      document.removeEventListener("visibilitychange", check);
      window.removeEventListener("pageshow", check);
    };
  }, [freeTrial, isMember]);

  const pollMandateStatus = useCallback(
    async (mandateId: number) => {
      if (!Number.isFinite(mandateId)) return;
      const epoch = mandatePollEpochRef.current;
      const pollToken = (mandatePollTokenRef.current.get(mandateId) ?? 0) + 1;
      mandatePollTokenRef.current.set(mandateId, pollToken);
      const stale = () =>
        epoch !== mandatePollEpochRef.current ||
        mandatePollTokenRef.current.get(mandateId) !== pollToken;
      const authToken = headerSafeToken(token);
      for (let attempt = 0; attempt < 12; attempt++) {
        if (attempt > 0) {
          await new Promise((resolve) =>
            window.setTimeout(resolve, MANDATE_STATUS_POLL_INTERVAL_MS),
          );
        }
        if (stale()) return;
        try {
          const result = await fetchMandateStatus({
            host: HOST,
            mandateId,
            authToken,
            organisationId,
          });
          if (stale()) return;
          if (isMandateActive(result.mandate_state)) {
            const ref = takeTrackedMandate(mandateId);
            if (ref) {
              const mandateUuid = result.mandate_uuid || ref.mandateUuid;
              sendCoinPaymentSuccess(ref.pixelContext, {
                order_id: mandateUuid || String(result.id),
                transaction_id: mandateUuid || String(result.id),
                amount: ref.amount,
                coin_pack_id: ref.coinPackId,
                coin_quantity: ref.coinQuantity,
                ...(mandateUuid ? { mandate_uuid: mandateUuid } : {}),
                is_subscription: true,
                ...(ref.isFreeTrial ? { is_free_trial: true } : {}),
              });
              if (!ref.isFreeTrial) {
                notifyNativeCoinPurchaseSuccess({
                  purchase_kind: "subscription",
                  coin_pack_id: ref.coinPackId,
                  amount: ref.amount,
                  currency: "INR",
                  coin_quantity: ref.coinQuantity,
                  order_id: mandateUuid || String(result.id),
                  transaction_id: mandateUuid || String(result.id),
                  organisation_id: ref.pixelContext.organisation_id,
                  ...(mandateUuid ? { mandate_uuid: mandateUuid } : {}),
                  is_subscription: true,
                });
              }
            }
            showPaymentStatusCallback?.("SUCCESS");
            refreshCoinStoreBalance();
            await refreshMembershipFromApiRef.current();
            return;
          }
          if (isMandateFailure(result.mandate_state)) {
            const ref = takeTrackedMandate(mandateId);
            if (ref) {
              sendCoinPaymentFailed(ref.pixelContext, {
                failure_reason: result.mandate_state,
                coin_pack_id: ref.coinPackId,
                is_subscription: true,
                ...(ref.isFreeTrial ? { is_free_trial: true } : {}),
              });
              if (!ref.isFreeTrial) {
                const mandateUuid = result.mandate_uuid || ref.mandateUuid;
                notifyNativeCoinPurchaseFailure({
                  purchase_kind: "subscription",
                  coin_pack_id: ref.coinPackId,
                  amount: ref.amount,
                  currency: "INR",
                  coin_quantity: ref.coinQuantity,
                  order_id: mandateUuid || String(result.id),
                  transaction_id: mandateUuid || String(result.id),
                  organisation_id: ref.pixelContext.organisation_id,
                  ...(mandateUuid ? { mandate_uuid: mandateUuid } : {}),
                  is_subscription: true,
                  failure_reason: normalizeMandateState(result.mandate_state),
                });
              }
            }
            showPaymentStatusCallback?.("FAILED");
            return;
          }
        } catch {
          // Transient error, keep polling
        }
      }
      if (stale()) return;
      // Keep session tracking so a later resume can still close the funnel.
      showPaymentStatusCallback?.("PENDING");
    },
    [token, organisationId],
  );

  useEffect(() => {
    const resume = () => {
      if (
        typeof document !== "undefined" &&
        document.visibilityState === "hidden"
      ) {
        return;
      }
      const ref = peekTrackedMandate();
      if (ref) void pollMandateStatus(ref.mandateId);
    };
    resume();
    document.addEventListener("visibilitychange", resume);
    window.addEventListener("focus", resume);
    window.addEventListener("pageshow", resume);
    return () => {
      mandatePollEpochRef.current += 1;
      document.removeEventListener("visibilitychange", resume);
      window.removeEventListener("focus", resume);
      window.removeEventListener("pageshow", resume);
    };
  }, [pollMandateStatus]);

  const zintleQuickRechargePacks = useMemo(
    () =>
      getZintleQuickRechargeSheetPacks({
        isMember,
        timerPack,
        micropacks: displayedPacks,
        featuredWeeklyPlan,
        basicWeeklyPlan,
        freeTrialPlanId: freeTrial?.planId,
      }),
    [
      isMember,
      timerPack,
      displayedPacks,
      featuredWeeklyPlan,
      basicWeeklyPlan,
      freeTrial,
    ],
  );

  const visibleAnalyticsPacks = useMemo(() => {
    const freeTrialPack = freeTrial ? freeTrialToStorePack(freeTrial) : null;
    if (quickRecharge) {
      return isBiffle
        ? getVisibleQuickRechargePacks({
            isMember,
            featuredWeeklyPlan,
            basicWeeklyPlan,
            subscriptionPlans: plansForSurface.plans,
            timerPack,
            micropacks: displayedPacks,
            freeTrialPack,
          })
        : [
            ...(freeTrialPack ? [freeTrialPack] : []),
            ...zintleQuickRechargePacks.filter(
              (pack) => pack.id !== freeTrialPack?.id,
            ),
          ];
    }
    if (isBiffle) {
      return getVisibleCoinStorePacks({
        isMember,
        featuredWeeklyPlan,
        basicWeeklyPlan,
        subscriptionPlans: plansForSurface.plans,
        timerPack,
        exclusiveDeals,
        topPlans,
        freeTrialPack,
      });
    }
    return getZintleVisibleStorePacks({
      isMember,
      featuredWeeklyPlan,
      basicWeeklyPlan,
      timerPack,
      exclusiveDeals,
      topPlans,
      freeTrialPack,
    });
  }, [
    quickRecharge,
    isBiffle,
    isMember,
    featuredWeeklyPlan,
    basicWeeklyPlan,
    plansForSurface.plans,
    timerPack,
    displayedPacks,
    zintleQuickRechargePacks,
    exclusiveDeals,
    topPlans,
    freeTrial,
  ]);

  useEffect(() => {
    if (
      !pixelContext ||
      storeViewedSentRef.current ||
      membershipLoading ||
      coinPacksLoading ||
      !trialOfferConfirmed
    ) {
      return;
    }
    if (visibleAnalyticsPacks.length === 0) return;
    storeViewedSentRef.current = true;
    const packs = visibleAnalyticsPacks.map((pack) =>
      toCoinPackForAnalytics(
        pack,
        analyticsFlagsForStorePack(
          pack,
          featuredWeeklyPlan,
          basicWeeklyPlan,
          freeTrial?.planId,
        ),
        { catalogOffer: !isBiffle },
      ),
    );
    if (quickRecharge) {
      sendQuickRechargePopupViewed(pixelContext, packs);
    } else {
      sendCoinStoreViewed(pixelContext, packs);
    }
  }, [
    pixelContext,
    membershipLoading,
    coinPacksLoading,
    trialOfferConfirmed,
    visibleAnalyticsPacks,
    quickRecharge,
    isBiffle,
  ]);

  useEffect(() => {
    const hasAnyPack =
      displayedPacks.length > 0 ||
      !!timerPack ||
      (!isMember && !!(freeTrial || featuredWeeklyPlan || basicWeeklyPlan));
    if (
      membershipLoading ||
      coinPacksLoading ||
      !trialOfferConfirmed ||
      !hasAnyPack
    ) {
      return;
    }

    if (quickRecharge) {
      // The trial banner is the first card. Don't report a coin as the
      // default while it is on screen. An in-session popup still defaults
      // to a coin, because that sheet is there to cover the live call.
      if (
        !isBiffle &&
        !isMember &&
        freeTrial &&
        !quickRechargeManualSelectRef.current &&
        !isInSessionCoinPopupSurface(quickRechargeSurface)
      ) {
        const initial = freeTrialToStorePack(freeTrial);
        const next = preferFreeTrialSelection(selectedPackage, initial, [
          featuredWeeklyPlan?.id,
          basicWeeklyPlan?.id,
        ]);
        if (next.id === initial.id) {
          if (next.id !== selectedPackage?.id) setSelectedPackage(next);
          fireDefaultCoinPackSelected(
            pixelContext,
            initial,
            visibleAnalyticsPacks,
            defaultPackSelectedRef,
            featuredWeeklyPlan,
            basicWeeklyPlan,
            freeTrial.planId,
            true,
          );
          return;
        }
      }

      if (
        isStartSessionCoinPopupSurface(quickRechargeSurface) &&
        !quickRechargeManualSelectRef.current
      ) {
        if (isBiffle && !isMember && freeTrial) {
          const initial = freeTrialToStorePack(freeTrial);
          const next = preferFreeTrialSelection(selectedPackage, initial, [
            featuredWeeklyPlan?.id,
            basicWeeklyPlan?.id,
          ]);
          if (next.id !== selectedPackage?.id) setSelectedPackage(next);
          if (next.id === initial.id) {
            setQuickRechargeHeaderPack({
              coins: initial.coins,
              price: initial.price,
            });
            fireDefaultCoinPackSelected(
              pixelContext,
              initial,
              visibleAnalyticsPacks,
              defaultPackSelectedRef,
              featuredWeeklyPlan,
              basicWeeklyPlan,
              freeTrial.planId,
              !isBiffle,
            );
          }
          return;
        }
        const pack100 = resolveStartSessionDefaultPack({
          packs: displayedPacks,
          featuredWeeklyPlan,
          basicWeeklyPlan,
          timerPack,
          isMember,
        });
        const recommended =
          pack100 ??
          (quickRechargeCallContext
            ? recommendLowestPackForOneMinute(
                quickRechargeCallContext,
                buildRecommendablePacks({
                  packs: displayedPacks,
                  featuredWeeklyPlan,
                  basicWeeklyPlan,
                  timerPack,
                  isMember,
                }),
              )
            : null);
        if (recommended) {
          const source =
            displayedPacks.find((pack) => pack.id === recommended.id) ??
            recommended;
          const initial: CoinStorePack = {
            ...source,
            id: recommended.id,
            price: recommended.price,
            name: recommended.name ?? source.name,
          };
          setSelectedPackage(initial);
          setQuickRechargeHeaderPack({
            coins: creditedCoinCount(source),
            price: recommended.price,
          });
          fireDefaultCoinPackSelected(
            pixelContext,
            initial,
            visibleAnalyticsPacks,
            defaultPackSelectedRef,
            featuredWeeklyPlan,
            basicWeeklyPlan,
            freeTrial?.planId,
            !isBiffle);
          return;
        }
      }

      // Ongoing call/chat: prefer ₹149 one-time pack — never default to weekly.
      // Header pack is locked once so taps don't change the continue-call copy.
      if (
        isInSessionCoinPopupSurface(quickRechargeSurface) &&
        !quickRechargeManualSelectRef.current
      ) {
        const inCallPack = resolveInCallDefaultPack(displayedPacks);
        if (inCallPack) {
          setSelectedPackage((prev) => {
            if (
              prev == null ||
              (freeTrial != null && prev.id === freeTrial.planId)
            ) {
              return inCallPack;
            }
            return prev;
          });
          if (!quickRechargeHeaderLockedRef.current) {
            quickRechargeHeaderLockedRef.current = true;
            setQuickRechargeHeaderPack({
              coins: creditedCoinCount(inCallPack),
              price: inCallPack.price,
            });
          }
          fireDefaultCoinPackSelected(
            pixelContext,
            inCallPack,
            visibleAnalyticsPacks,
            defaultPackSelectedRef,
            featuredWeeklyPlan,
            basicWeeklyPlan,
            freeTrial?.planId,
            !isBiffle);
          return;
        }
      }

      if (isBiffle && !isMember && freeTrial && !quickRechargeManualSelectRef.current) {
        const initial = freeTrialToStorePack(freeTrial);
        const next = preferFreeTrialSelection(selectedPackage, initial, [
          featuredWeeklyPlan?.id,
          basicWeeklyPlan?.id,
        ]);
        if (next.id !== selectedPackage?.id) setSelectedPackage(next);
        if (next.id === initial.id) {
          if (!quickRechargeHeaderLockedRef.current) {
            if (isInSessionCoinPopupSurface(quickRechargeSurface)) {
              quickRechargeHeaderLockedRef.current = true;
            }
            setQuickRechargeHeaderPack((prev) =>
              prev ?? { coins: initial.coins, price: initial.price },
            );
          }
          fireDefaultCoinPackSelected(
            pixelContext,
            initial,
            visibleAnalyticsPacks,
            defaultPackSelectedRef,
            featuredWeeklyPlan,
            basicWeeklyPlan,
            freeTrial.planId,
            !isBiffle);
        }
        return;
      }

      if (isBiffle && !isMember && featuredWeeklyPlan) {
        const initial = weeklyPlanToStorePack(featuredWeeklyPlan);
        setSelectedPackage((prev) => prev ?? initial);
        if (!quickRechargeHeaderLockedRef.current) {
          if (isInSessionCoinPopupSurface(quickRechargeSurface)) {
            quickRechargeHeaderLockedRef.current = true;
          }
          setQuickRechargeHeaderPack((prev) =>
            prev ?? { coins: initial.coins, price: initial.price },
          );
        }
        if (!quickRechargeManualSelectRef.current) {
          fireDefaultCoinPackSelected(
            pixelContext,
            initial,
            visibleAnalyticsPacks,
            defaultPackSelectedRef,
            featuredWeeklyPlan,
            basicWeeklyPlan,
            freeTrial?.planId,
            !isBiffle);
        }
      } else if (isMember && timerPack) {
        setSelectedPackage((prev) => prev ?? timerPack);
        if (!quickRechargeHeaderLockedRef.current) {
          if (isInSessionCoinPopupSurface(quickRechargeSurface)) {
            quickRechargeHeaderLockedRef.current = true;
          }
          setQuickRechargeHeaderPack((prev) =>
            prev ?? {
              coins: creditedCoinCount(timerPack),
              price: timerPack.price,
            },
          );
        }
        if (!quickRechargeManualSelectRef.current) {
          fireDefaultCoinPackSelected(
            pixelContext,
            timerPack,
            visibleAnalyticsPacks,
            defaultPackSelectedRef,
            featuredWeeklyPlan,
            basicWeeklyPlan,
            freeTrial?.planId,
            !isBiffle);
        }
      } else if (displayedPacks[0]) {
        const initial = displayedPacks[0];
        setSelectedPackage((prev) => prev ?? initial);
        if (!quickRechargeHeaderLockedRef.current) {
          if (isInSessionCoinPopupSurface(quickRechargeSurface)) {
            quickRechargeHeaderLockedRef.current = true;
          }
          setQuickRechargeHeaderPack((prev) =>
            prev ?? {
              coins: creditedCoinCount(initial),
              price: initial.price,
            },
          );
        }
        if (!quickRechargeManualSelectRef.current) {
          fireDefaultCoinPackSelected(
            pixelContext,
            initial,
            visibleAnalyticsPacks,
            defaultPackSelectedRef,
            featuredWeeklyPlan,
            basicWeeklyPlan,
            freeTrial?.planId,
            !isBiffle);
        }
      }
      return;
    }

    // Non-members with a visible trial card land on that card. Weekly stays
    // the fallback when the trial is hidden.
    if (!isMember && freeTrial && !quickRechargeManualSelectRef.current) {
      const initial = freeTrialToStorePack(freeTrial);
      const next = preferFreeTrialSelection(selectedPackage, initial, [
        featuredWeeklyPlan?.id,
        basicWeeklyPlan?.id,
      ]);
      if (next.id !== selectedPackage?.id) setSelectedPackage(next);
      if (next.id === initial.id) {
        fireDefaultCoinPackSelected(
          pixelContext,
          initial,
          visibleAnalyticsPacks,
          defaultPackSelectedRef,
          featuredWeeklyPlan,
          basicWeeklyPlan,
          freeTrial.planId,
            !isBiffle);
      }
      return;
    }

    if (!isMember && featuredWeeklyPlan) {
      const initial = weeklyPlanToStorePack(featuredWeeklyPlan);
      setSelectedPackage((prev) => prev ?? initial);
      fireDefaultCoinPackSelected(
        pixelContext,
        initial,
        visibleAnalyticsPacks,
        defaultPackSelectedRef,
        featuredWeeklyPlan,
        basicWeeklyPlan,
        freeTrial?.planId,
            !isBiffle);
      return;
    }

    // For members, default select the timer coin pack
    if (isMember) {
      const coin100Pack = displayedPacks.find(
        (p) => p.product_id === TIMER_COIN_PRODUCT_ID,
      );
      if (!coin100Pack) return;

      setSelectedPackage((prev) => prev ?? coin100Pack);
      fireDefaultCoinPackSelected(
        pixelContext,
        coin100Pack,
        visibleAnalyticsPacks,
        defaultPackSelectedRef,
        featuredWeeklyPlan,
        basicWeeklyPlan,
        undefined,
            !isBiffle);
    }
  }, [
    membershipLoading,
    coinPacksLoading,
    trialOfferConfirmed,
    quickRecharge,
    quickRechargeSurface,
    quickRechargeCallContext,
    displayedPacks,
    pixelContext,
    timerPack,
    isMember,
    featuredWeeklyPlan,
    basicWeeklyPlan,
    freeTrial,
    selectedPackage,
    visibleAnalyticsPacks,
    isBiffle,
  ]);

  useEffect(() => {
    if (!selectedPackage?.id) return;
    if (
      subscriptionPlanIds.includes(selectedPackage.id) &&
      !isCatalogCoinPack(selectedPackage)
    ) {
      return;
    }
    const packStillAvailable =
      displayedPacks.some((p) => p.id === selectedPackage.id) ||
      timerPack?.id === selectedPackage.id;
    if (!packStillAvailable) {
      setSelectedPackage(null);
    }
  }, [displayedPacks, selectedPackage, subscriptionPlanIds, timerPack]);

  const handlePackSelect = (pkg: CoinStorePack, index: number) => {
    if (paymentInProgressRef.current) return;
    quickRechargeManualSelectRef.current = true;
    const enriched = enrichStorePackWithWeeklyPlan(
      pkg,
      featuredWeeklyPlan,
      basicWeeklyPlan,
    );
    setSelectedPackage(enriched);
    const skipTrialRow = enriched.purchaseSurface === "weekly" && freeTrial != null;
    const resolvedIndex = visibleAnalyticsPacks.findIndex(
      (p, position) =>
        (!skipTrialRow || position > 0) &&
        p.id === enriched.id &&
        (p.product_id ?? "") === (enriched.product_id ?? ""),
    );
    const flags = analyticsFlagsForStorePack(
      enriched,
      featuredWeeklyPlan,
      basicWeeklyPlan,
      freeTrial?.planId,
    );
    const position = resolvedIndex >= 0 ? resolvedIndex : index;
    const analyticsPack = toCoinPackForAnalytics(enriched, flags, {
      catalogOffer: !isBiffle,
    });
    sendCoinPackSelected(pixelContext, analyticsPack, position);
    if (!isBiffle) {
      sendCoinCtaClicked(pixelContext, { cta: "pack", pack: analyticsPack });
    }
  };

  const openFullCoinStore = () => {
    sendCoinCtaClicked(pixelContext, { cta: "more_plans" });
    const w = window;
    if (w.ReactNativeWebView?.postMessage) {
      try {
        w.ReactNativeWebView.postMessage(
          JSON.stringify({ action: "openCoinStore" }),
        );
      } catch {
        // Native bridge unavailable — still open the store below.
      }
    }
    setOpenedFullStore(true);
  };

  const openCoinHistory = (source: "coin_balance" | "help") => {
    sendCoinCtaClicked(pixelContext, { cta: source });
    setOpenedCoinHistory(true);
  };

  const handleDesktopRecharge = async (pkg: CoinStorePack, index: number) => {
    if (paymentInProgressRef.current) return;
    handlePackSelect(pkg, index);
    await handlePayClick(pkg);
  };

  const handlePayClick = async (pkg?: CoinStorePack) => {
    const packageToUse = pkg;
    if (!packageToUse) return;
    if (paymentInProgressRef.current) return;

    // If user is logged out, open login popup instead of creating order
    if (!isLoggedIn) {
      setShowLogin(true);
      setShowCoins(true);
      return;
    }

    if (!packageToUse?.id) {
      console.warn("No coin_pack_id available for package", packageToUse);
      return;
    }

    const epoch = acquirePaymentLock();
    if (!epoch) return;
    setPendingPurchase(pendingPurchaseFromPack(packageToUse));
    const handoff = retainLockUntilCheckoutSettles(
      getPaymentGatewayFromUrl() === "PhonePe" ? "phonepe" : "easebuzz",
      () => releasePaymentLock(epoch),
    );
    const slowStart = window.setTimeout(() => handoff.onClosed(), 45_000);

    try {
      const result = await createOrderAndInitiatePayment(
        packageToUse.id,
        token,
        {
          trackCoinPixels: true,
          pixelContext,
          coinPack: {
            id: packageToUse.id,
            name: packageToUse.name,
            price: catalogPriceDisplay(packageToUse).main,
            coins: packageToUse.coins,
            bonus_coins: packageToUse.bonus_coins ?? 0,
          },
          onCheckoutClosed: handoff.onClosed,
        },
        organisationId,
      );
      window.clearTimeout(slowStart);
      if (result.checkoutLaunched && pixelContext) {
        notifyNativeCoinPurchaseInitiated({
          purchase_kind: "one_time",
          coin_pack_id: packageToUse.id,
          amount: catalogPriceDisplay(packageToUse).main,
          currency: "INR",
          coin_quantity: packageToUse.coins,
          organisation_id: pixelContext.organisation_id,
        });
      }
      if (paymentEpochRef.current !== epoch) return;
      if (!result.checkoutLaunched) handoff.onClosed();
      else handoff.armGiveUp();
    } catch (e) {
      window.clearTimeout(slowStart);
      if (isApiErrorCode(e, "intro_coin_pack_already_purchased")) {
        handoff.onClosed();
        refreshCoinStoreCatalog();
        return;
      }
      console.error("Failed to create coin order from CoinsPage", e);
      handoff.onClosed();
    }
  };

  // Zintle paints packs as soon as the catalog is ready. Trial and weekly rows
  // fill in when subscription plans land. Biffle's Continue pays the selected
  // plan, so that sheet still waits.
  const waitForNonMemberPlans =
    isBiffle && isMemberQuery === false && membershipLoading;

  if (coinPacksLoading || waitForNonMemberPlans) {
    return (
      <CoinStoreSkeleton isBiffle={isBiffle} quickRecharge={quickRecharge} />
    );
  }

  const handleMobileRecharge = (pkg?: CoinStorePack) => {
    // Biffle's Continue button is onClick={onRecharge}, so the click event
    // arrives here. Only a real pack should override the selected package.
    const clicked =
      pkg != null && typeof pkg.id === "number" && typeof pkg.price === "number"
        ? pkg
        : null;
    const target = clicked ?? selectedPackage;
    if (!target || paymentInProgressRef.current) return;
    if (!isLoggedIn) {
      setShowLogin(true);
      setShowCoins(true);
      return;
    }

    // Subscription plans from the plans API use mandate flow
    // A catalog coin can share a numeric id with the intro plan. product_id
    // is only set on coin-pack rows, so that tap stays a coin purchase.
    const catalogCoin = isCatalogCoinPack(target);
    const isSubscriptionPlan =
      !isMember && !catalogCoin && subscriptionPlanIds.includes(target.id);
    console.log(
      "[CoinStore] isSubscriptionPlan:",
      isSubscriptionPlan,
      "selectedPackage.id:",
      target.id,
    );

    if (isSubscriptionPlan) {
      const epoch = acquirePaymentLock();
      if (!epoch) return;
      setPendingPurchase(pendingPurchaseFromPack(target));
      const planId = target.id;
      // A weekly row can share the banner's plan id. Only the banner is the trial.
      const purchasingTrial = isTrialBannerPurchase(target, freeTrial?.planId);
      void (async () => {
        const slowStart = window.setTimeout(
          () => releasePaymentLock(epoch),
          45_000,
        );
        try {
          if (purchasingTrial && isLoggedIn) {
            const gate = await readTrialPurchaseGateRef.current();
            if (gate !== "open" || paymentEpochRef.current !== epoch) return;
          }
          if (paymentEpochRef.current !== epoch) return;
          const launched = await handleSubscriptionMandateInit(planId, target);
          window.clearTimeout(slowStart);
          if (paymentEpochRef.current !== epoch) return;
          // The mandate request can finish before Android shows the app
          // chooser. Keep this card busy until the webview is covered or the
          // chooser has had time to appear.
          if (launched) await waitForUpiHandoff();
        } finally {
          window.clearTimeout(slowStart);
          releasePaymentLock(epoch);
        }
      })();
    } else {
      void handlePayClick(target);
    }
  };

  const handleSubscriptionMandateInit = async (
    planId: number,
    pack?: CoinStorePack,
  ): Promise<boolean> => {
    if (!isLoggedIn) {
      setShowLogin(true);
      return false;
    }
    const clicked = pack && pack.id === planId ? pack : null;
    const source =
      clicked ??
      (freeTrial?.planId === planId
        ? freeTrialToStorePack(freeTrial)
        : featuredWeeklyPlan?.id === planId
          ? weeklyPlanToStorePack(featuredWeeklyPlan)
          : basicWeeklyPlan?.id === planId
            ? weeklyPlanToStorePack(basicWeeklyPlan)
            : null);
    const flags = source
      ? analyticsFlagsForStorePack(
          source,
          featuredWeeklyPlan,
          basicWeeklyPlan,
          freeTrial?.planId,
        )
      : null;
    const analyticsPack = source
      ? toCoinPackForAnalytics(source, { ...flags, is_subscription: true })
      : null;
    if (analyticsPack) {
      sendCoinPaymentInitiated(pixelContext, analyticsPack);
    }
    const failArgs = (failure_reason: string) => ({
      failure_reason,
      ...(analyticsPack
        ? {
            coin_pack_id: analyticsPack.id,
            ...(analyticsPack.is_subscription
              ? { is_subscription: true as const }
              : {}),
            ...(analyticsPack.is_free_trial
              ? { is_free_trial: true as const }
              : {}),
          }
        : {}),
    });
    try {
      const authToken = headerSafeToken(token);
      const targetApp =
        new URLSearchParams(location.search).get("target_app") ||
        "com.phonepe.app";
      const r = await fetch(
        `${HOST}/api/v1/monetization/subscriptions/mandate/initiate/`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
            ...appHeaders(organisationId),
          },
          body: JSON.stringify({
            plan_id: planId,
            payment_instrument_type: "UPI_INTENT",
            device_os: "ANDROID",
            target_app: targetApp,
          }),
        },
      );
      let data: any = {};
      try {
        data = await r.json();
      } catch {
        data = {};
      }
      console.log("[CoinStore] Mandate initiate response:", data);

      if (!r.ok || !data.success || !data.data) {
        if (apiErrorCode(data) === "intro_coin_pack_required") {
          showPaymentStatusCallback?.("FAILED");
          return false;
        }
        const errMsg = data.error_message ?? "Failed to initiate subscription";
        console.error("[CoinStore] Mandate initiation failed:", errMsg);
        sendCoinPaymentFailed(pixelContext, failArgs(errMsg));
        showPaymentStatusCallback?.("FAILED");
        return false;
      }
      const mandateData = data.data;
      const mandateId = Number(mandateData.id);
      const redirectUrl = resolveMandateRedirectUrl(mandateData);
      console.log("[CoinStore] Mandate redirect URL:", redirectUrl);
      if (!redirectUrl) {
        console.error(
          "[CoinStore] No redirect URL in mandate response",
          mandateData,
        );
        sendCoinPaymentFailed(
          pixelContext,
          failArgs("No redirect URL in mandate response"),
        );
        clearTrackedMandate();
        showPaymentStatusCallback?.("FAILED");
        return false;
      }
      if (analyticsPack && pixelContext && Number.isFinite(mandateId)) {
        const mandateUuid =
          mandateData.mandate_uuid != null
            ? String(mandateData.mandate_uuid)
            : "";
        saveTrackedMandate({
          mandateId,
          mandateUuid,
          coinPackId: analyticsPack.id,
          amount: analyticsPack.price,
          coinQuantity: analyticsPack.coins,
          isSubscription: true,
          ...(analyticsPack.is_free_trial ? { isFreeTrial: true } : {}),
          pixelContext,
        });
        if (analyticsPack.is_free_trial !== true) {
          notifyNativeCoinPurchaseInitiated({
            purchase_kind: "subscription",
            coin_pack_id: analyticsPack.id,
            amount: analyticsPack.price,
            currency: "INR",
            coin_quantity: analyticsPack.coins,
            organisation_id: pixelContext.organisation_id,
            is_subscription: true,
          });
        }
      }
      const w = window;
      if (w.ReactNativeWebView?.postMessage) {
        try {
          w.ReactNativeWebView.postMessage(
            JSON.stringify({
              mandateId: String(mandateData.id),
              status: mandateData.mandate_state,
              redirectUrl,
            }),
          );
        } catch {
          // Native bridge unavailable — still open UPI below
        }
      }
      // Keep this document alive for mandate polling (hidden anchor, not
      // location.href). Do not pass targetApp — wrapping upi:// with
      // package=com.phonepe.app makes Chrome open Play Store instead of the
      // UPI app chooser.
      openMandateRedirectUrl(redirectUrl);
      if (Number.isFinite(mandateId)) {
        void pollMandateStatus(mandateId);
      }
      return true;
    } catch (e) {
      console.error("[CoinStore] Mandate initiation error:", e);
      sendCoinPaymentFailed(
        pixelContext,
        failArgs(
          e instanceof Error ? e.message : "Mandate initiation error",
        ),
      );
      clearTrackedMandate();
      showPaymentStatusCallback?.("FAILED");
      return false;
    }
  };

  if (openedCoinHistory) {
    return (
      <CoinHistory
        onBack={() => setOpenedCoinHistory(false)}
        coinBalance={coinBalance}
      />
    );
  }

  if (quickRecharge) {
    if (!isBiffle) {
      return (
        <QuickRechargePopup
          layout="page"
          packs={zintleQuickRechargePacks}
          onMorePlans={openFullCoinStore}
          selectedPackageId={selectedPackage?.id ?? null}
          onPackSelect={handlePackSelect}
          onContinue={handleMobileRecharge}
          isMember={isMember}
          featuredWeeklyPlan={featuredWeeklyPlan}
          basicWeeklyPlan={basicWeeklyPlan}
          freeTrial={freeTrial}
          timerPack={timerPack}
          callContext={quickRechargeCallContext}
          surface={quickRechargeSurface}
          headerPack={quickRechargeHeaderPack}
          coinBalance={coinBalance}
          paymentInProgress={isPaymentInProgress}
          pendingPurchase={pendingPurchase}
        />
      );
    }

    return (
      <div className="fixed inset-0 z-50 flex h-dvh max-h-dvh min-h-0 flex-col overflow-hidden bg-white">
        <Suspense
          fallback={
            <CoinStoreSkeleton isBiffle={isBiffle} quickRecharge />
          }
        >
          <StoreThemeProvider cheebo={isCheebo}>
            <QuickRechargePopupBiffle
              layout="page"
              packs={displayedPacks}
              selectedPackageId={selectedPackage?.id ?? null}
              onPackSelect={handlePackSelect}
              onContinue={handleMobileRecharge}
              onMorePlans={openFullCoinStore}
              isMember={isMember}
              featuredWeeklyPlan={featuredWeeklyPlan}
              basicWeeklyPlan={basicWeeklyPlan}
              subscriptionPlans={plansForSurface.plans}
              freeTrial={freeTrial}
              introCard={introCard}
              highlightedSubscriptionId={plansForSurface.highlightedSubscriptionId}
              timerPack={timerPack}
              offerLimit={null}
              callContext={quickRechargeCallContext}
              surface={quickRechargeSurface}
              headerPack={quickRechargeHeaderPack}
              coinBalance={coinBalance}
              paymentInProgress={isPaymentInProgress}
              pendingPurchase={pendingPurchase}
            />
          </StoreThemeProvider>
        </Suspense>
      </div>
    );
  }

  const coinStoreMobileProps = {
    timerPack,
    exclusiveDeals,
    topPlans,
    selectedPackageId: selectedPackage?.id ?? null,
    onPackSelect: handlePackSelect,
    onRecharge: handleMobileRecharge,
    isMember,
    featuredWeeklyPlan,
    basicWeeklyPlan,
    freeTrial,
    paymentInProgress: isPaymentInProgress,
  };

  return (
    <div
      className={`md:min-h-screen md:pb-8 ${
        isCheebo
          ? "bg-cheebo-cream font-jakarta"
          : isBiffle
            ? "bg-white"
            : "bg-brand-bg"
      }`}
    >
      {isBiffle ? (
        <Suspense fallback={<CoinStoreSkeleton isBiffle />}>
          <StoreThemeProvider cheebo={isCheebo}>
            <CoinStoreMobileBiffle
              {...coinStoreMobileProps}
              introCard={introCard}
              highlightedSubscriptionId={plansForSurface.highlightedSubscriptionId}
              subscriptionPlans={plansForSurface.plans}
              coinBalance={coinBalance}
              onOpenCoinHistory={openCoinHistory}
              onBack={
                openedFullStore ? () => setOpenedFullStore(false) : undefined
              }
              pendingPurchase={pendingPurchase}
            />
          </StoreThemeProvider>
        </Suspense>
      ) : (
          <CoinStoreMobile
            {...coinStoreMobileProps}
            coinBalance={coinBalance}
          onOpenCoinHistory={openCoinHistory}
          pendingPurchase={pendingPurchase}
        />
      )}

      <div className="container mx-auto hidden px-4 pb-8 pt-12 md:block md:pb-20">
        <h2
          className={`mb-12 text-center text-3xl font-bold ${isBiffle ? "text-gray-900" : "text-white"}`}
        >
          Coin Packages
        </h2>

        {isBiffle ? (
          <div className="hidden md:grid md:grid-cols-2 lg:grid-cols-4 gap-6 max-w-6xl mx-auto">
            {displayedPacks.map((pkg, i) => (
              <div
                key={i}
                className={`relative rounded-3xl border bg-white p-6 text-center transition-transform hover:-translate-y-1 ${
                  pkg.highlight
                    ? `border-2 shadow-md ${isCheebo ? "border-cheebo-purple" : "border-[#FACC15]"}`
                    : "border-gray-200 hover:shadow-md"
                }`}
              >
                {pkg.tag && (
                  <span className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full bg-violet-600 px-3 py-1 text-xs font-bold text-white">
                    {pkg.tag}
                  </span>
                )}
                <h3 className="mb-4 flex items-center justify-center gap-2 text-xl font-bold leading-none text-gray-900">
                  {isCheebo ? (
                    <CheeboCoinIcon className={BIFFLE_COIN_ICON_CLASS} />
                  ) : (
                    <BiffleCoinIcon className={BIFFLE_COIN_ICON_CLASS} />
                  )}
                  <span>{pkg.coins} Coins</span>
                </h3>
                <p className="mb-6 text-2xl font-bold text-gray-900">
                  ₹{pkg.price}
                </p>
                <button
                  onClick={() => handleDesktopRecharge(pkg, i)}
                  disabled={isPaymentInProgress}
                  className={`w-full py-3 font-bold text-white transition-opacity hover:opacity-90 disabled:opacity-40 ${
                    isCheebo ? "rounded-full bg-cheebo-purple" : "rounded-xl"
                  }`}
                  style={isCheebo ? undefined : campaignCtaGradientStyle(true)}
                >
                  {isPaymentInProgress &&
                  pendingPurchase?.id === pkg.id &&
                  (pendingPurchase.surface == null ||
                    pendingPurchase.surface === "coin") &&
                  (pendingPurchase.productId ?? "") === (pkg.product_id ?? "")
                    ? "Processing..."
                    : isLoggedIn
                      ? "Pay"
                      : "Login"}
                </button>
              </div>
            ))}
          </div>
        ) : (
          <div className="hidden md:grid md:grid-cols-2 lg:grid-cols-4 gap-6 max-w-6xl mx-auto">
            {displayedPacks.map((pkg, i) => (
              <div
                key={i}
                className={`relative glass-card rounded-3xl p-6 text-center transition-transform hover:-translate-y-1 ${
                  pkg.highlight
                    ? "border-2 border-brand-gold shadow-[0_0_20px_rgba(255,215,0,0.3)]"
                    : "hover:bg-white/5"
                }`}
              >
                {pkg.tag && (
                  <span
                    className={`absolute -top-3 left-1/2 -translate-x-1/2 text-xs font-bold px-3 py-1 rounded-full ${
                      pkg.highlight
                        ? "bg-brand-gold text-black"
                        : "text-green-600 bg-green-100"
                    }`}
                  >
                    {pkg.tag}
                  </span>
                )}
                <h3 className="mb-4 flex items-center justify-center gap-2 text-xl font-bold leading-none text-white">
                  <ZintleCoinIcon className={COIN_ICON_CLASS} />
                  <span>{packCardFigures(pkg).coins} Coins</span>
                </h3>
                <p className="text-2xl font-bold text-white mb-6">
                  ₹{pkg.price}
                </p>
                <button
                  onClick={() => handleDesktopRecharge(pkg, i)}
                  disabled={isPaymentInProgress}
                  className="w-full bg-gradient-to-r from-brand-primary to-brand-secondary hover:opacity-90 text-white font-bold py-3 rounded-xl transition-all shadow-lg shadow-brand-primary/20 disabled:opacity-40"
                >
                  {isPaymentInProgress &&
                  pendingPurchase?.id === pkg.id &&
                  (pendingPurchase.surface == null ||
                    pendingPurchase.surface === "coin") &&
                  (pendingPurchase.productId ?? "") === (pkg.product_id ?? "")
                    ? "Processing..."
                    : isLoggedIn
                      ? "Recharge"
                      : "Login"}
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

const SafetySection = () => (
  <section id="safety-band" className="znw-safety-sec">
    <div className="znw-wrap">
      <div className="znw-safety-box">
        <div
          className="znw-sec-head"
          style={{ marginBottom: 8, textAlign: "left", maxWidth: "none" }}
        >
          <div className="znw-sec-tag" style={{ color: "rgb(94,234,212)" }}>
            Trust &amp; safety first
          </div>
          <h2 className="znw-sec-title">Built to be a safe place to open up</h2>
          <p className="znw-sec-sub" style={{ marginTop: 8 }}>
            You're sharing real feelings and personal questions. We take that
            seriously — here's how we protect you.
          </p>
        </div>
        <div className="znw-safety-grid">
          {[
            [
              "🛡️",
              "Quality you can trust",
              "Guidance is grounded in real domain knowledge, quality-checked and continually improved.",
            ],
            [
              "🤝",
              "Honest & transparent",
              "Every persona is labelled AI. None will claim to be human.",
            ],
            [
              "🔐",
              "Privacy protected",
              "Chats are encrypted in transit and at rest. You decide what your persona remembers, and you can delete it anytime. Aligned to India's DPDP Act.",
            ],
            [
              "⚖️",
              "No false promises",
              "Zintle is for reflection and companionship — never a substitute for professional medical, legal or financial advice.",
            ],
            [
              "💚",
              "Care when it counts",
              "If we sense you're in distress, we gently point you to professional support and trusted helplines.",
            ],
            [
              "🔞",
              "18+ & age-aware",
              "Any mature content is strictly age-gated and kept fully separate from the everyday experience.",
            ],
          ].map(([ic, h, p]) => (
            <div key={h} className="znw-sf">
              <div className="znw-sfi">{ic}</div>
              <h4>{h}</h4>
              <p>{p}</p>
            </div>
          ))}
        </div>
        <div className="znw-safety-bar">
          <div className="znw-sb-item">
            <span className="znw-sb-ic">🚩</span> Report any chat in one tap
          </div>
          <div className="znw-sb-item">
            <span className="znw-sb-ic">👥</span> Human review of flagged
            content
          </div>
          <div className="znw-sb-item">
            <span className="znw-sb-ic">🔒</span> Encrypted in transit and at
            rest
          </div>
          <div className="znw-sb-links">
            <Link to="/guidelines">Community Guidelines</Link>
            <span>·</span>
            <Link to="/privacy">Privacy Policy</Link>
            <span>·</span>
            <Link to="/child-safety">Child Safety Standards</Link>
          </div>
        </div>
      </div>
    </div>
  </section>
);

const GetAppSection = ({
  setShowLogin,
}: {
  setShowLogin: (v: boolean) => void;
}) => (
  <section id="get" className="znw-get">
    <div className="znw-wrap">
      <div className="znw-final">
        <div style={{ marginBottom: 18 }}>
          <ZintleLogoSvg height={40} />
        </div>
        <h2>
          Someone is ready to listen.
          <br />
          Right now.
        </h2>
        <p>
          Meet your persona in under a minute, in your language.
        </p>
        <div className="znw-hero-cta" style={{ justifyContent: "center" }}>
          <a
            href="https://play.google.com/store/apps/details?id=ai.zintle"
            target="_blank"
            rel="noopener noreferrer"
            className="znw-gplay lg"
            aria-label="Get it on Google Play"
          >
            <GooglePlayIcon size="lg" />
            <span className="gp-txt">
              <small>GET IT ON</small>
              <strong>Google Play</strong>
            </span>
          </a>
          <button
            className="pill pill-ghost"
            style={{ height: 54, padding: "0 28px", fontSize: 15 }}
            onClick={() => setShowLogin(true)}
          >
            Start your first chat
          </button>
        </div>
        <p style={{ marginTop: 18, fontSize: 13, color: "var(--muted)" }}>
          iOS coming soon · Apni baat. Apni bhasha. Apna Zintle.
        </p>
      </div>
    </div>
  </section>
);

const Footer = () => {
  const location = useLocation();
  const pendingTop = useRef(false);

  useLayoutEffect(() => {
    if (!pendingTop.current) return;
    pendingTop.current = false;
    window.scrollTo(0, 0);
  }, [location.pathname, location.search, location.hash]);

  const onFooterNavigate = (event: React.MouseEvent, to: string) => {
    if (
      event.defaultPrevented ||
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    ) {
      return;
    }
    const target = (to.split("?")[0].split("#")[0] || "/").replace(/\/+$/, "") || "/";
    const here = location.pathname.replace(/\/+$/, "") || "/";
    if (here === target && location.hash === "") {
      window.scrollTo(0, 0);
      return;
    }
    pendingTop.current = true;
  };

  const footerLink = (to: string, label: React.ReactNode) => (
    <Link to={to} onClick={(event) => onFooterNavigate(event, to)}>
      {label}
    </Link>
  );

  return (
    <footer className="znw-footer">
      <div className="znw-wrap">
        <div className="znw-foot">
          <div>
            <Link
              to="/"
              onClick={(event) => onFooterNavigate(event, "/")}
              style={{ display: "inline-block", marginBottom: 10 }}
            >
              <ZintleLogoSvg height={28} />
            </Link>
            <p>
              Zintle is a platform for AI personas trained like professionals:
              astrologers, storytellers, coaches and companions who speak your
              language and remember you.
            </p>
            <div className="znw-foot-social">
              <span className="fs-label">Follow us</span>
              <div className="fs-row">
                <a
                  href="https://x.com/zintleapp"
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Zintle on X"
                >
                  <svg
                    width="16"
                    height="16"
                    viewBox="0 0 24 24"
                    fill="currentColor"
                    aria-hidden="true"
                  >
                    <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24h-6.66l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
                  </svg>
                </a>
                <a
                  href="https://www.instagram.com/zintleapp/"
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Zintle on Instagram"
                >
                  <svg
                    width="16"
                    height="16"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    aria-hidden="true"
                  >
                    <rect x="2" y="2" width="20" height="20" rx="5.5" />
                    <circle cx="12" cy="12" r="4.2" />
                    <circle
                      cx="17.4"
                      cy="6.6"
                      r="1.2"
                      fill="currentColor"
                      stroke="none"
                    />
                  </svg>
                </a>
                <a
                  href="https://facebook.com/Zintle.ai"
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Zintle on Facebook"
                >
                  <svg
                    width="16"
                    height="16"
                    viewBox="0 0 24 24"
                    fill="currentColor"
                    aria-hidden="true"
                  >
                    <path d="M22 12.06C22 6.5 17.52 2 12 2S2 6.5 2 12.06c0 5 3.66 9.15 8.44 9.94v-7.03H7.9v-2.9h2.54V9.85c0-2.5 1.49-3.89 3.77-3.89 1.09 0 2.24.2 2.24.2v2.46h-1.26c-1.24 0-1.63.77-1.63 1.56v1.88h2.78l-.44 2.9h-2.34V22c4.78-.79 8.44-4.94 8.44-9.94z" />
                  </svg>
                </a>
              </div>
            </div>
          </div>

          <div className="znw-foot-cols">
            <div className="znw-foot-col">
              <h5>Company</h5>
              {footerLink("/about", "About Us")}
              {footerLink("/creators", "For Creators")}
              {footerLink("/contact", "Contact Support")}
            </div>
            <div className="znw-foot-col">
              <h5>Community</h5>
              {footerLink("/safety", "Safety Center")}
              {footerLink("/guidelines", "Guidelines")}
              {footerLink("/pricing", "Plans & Pricing")}
            </div>
            <div className="znw-foot-col">
              <h5>Legal</h5>
              {footerLink("/terms", "Terms of Use")}
              {footerLink("/privacy", "Privacy Policy")}
              {footerLink("/refund", "Refund Policy")}
              {footerLink("/child-safety", "Child Safety Standards")}
            </div>
          </div>
        </div>

        <p className="znw-disclaimer">
          Zintle personas are AI, not real people. Conversations are for
          reflection, companionship and entertainment, and are not a substitute
          for professional medical, psychological, legal or financial advice. If
          you are in crisis, please contact a qualified professional or a local
          helpline. Zintle is for users 18+.
        </p>

        <div className="znw-foot-bottom">
          <span>© 2026 Sofnics Tech Labs Pvt. Ltd. All rights reserved.</span>
          <span>Made in India, for the world 🇮🇳</span>
        </div>
      </div>
    </footer>
  );
};

const MarketingDocumentMeta = () => {
  const location = useLocation();
  const path = normalizePathBasename(location.pathname);

  useEffect(() => {
    if (isAppShellPath(path)) {
      document.title = APP_SHELL_DOCUMENT_TITLE;
      document.querySelector('meta[name="description"]')?.remove();
      return;
    }
    const meta = getRouteMeta(path);
    document.title = meta.title;
    let description = document.querySelector('meta[name="description"]');
    if (!description) {
      description = document.createElement("meta");
      description.setAttribute("name", "description");
      document.head.appendChild(description);
    }
    description.setAttribute("content", meta.description);
  }, [path]);

  return null;
};

const Layout = () => {
  const location = useLocation();
  const appPath = normalizePathBasename(location.pathname);
  const organisationId = useMemo(
    () => getOrganisationIdFromSearch(location.search, location.pathname),
    [location.search, location.pathname],
  );
  const isCoinsPage = appPath === "/coins";
  const isCoinHistoryPage = appPath === "/coins/history";
  const isQuickRechargeCoinsPage =
    isCoinsPage && isQuickRechargeFromSearch(location.search);
  const isSubscriptionsPage = appPath === "/subscriptions";
  const hasQueryAuth = Boolean(
    headerSafeToken(
      readQueryWithPrivate(
        location.search,
        location.pathname,
        organisationId,
      ).get("id"),
    ),
  );
  const isCampaignQuery = parseIsCampaignParam(
    new URLSearchParams(location.search).get("is_campaign"),
  );
  const isCampaignPage =
    appPath === "/campaign" || appPath.startsWith("/campaign/");
  const isWelcomeBackOfferPage = appPath === "/welcome-back-offer";
  const isFbRedirectPage = appPath === "/fb-redirect";
  const isPaymentStatusPage = appPath === "/payment-status";
  const [showLogin, setShowLogin] = useState(false);
  const [showCoins, setShowCoins] = useState(false);
  const [isLoggedIn, setIsLoggedIn] = useState(hasAnyJwtInStorage());
  const [packBoot] = useState(() => readInitialCoinPacksState());
  const [coinPacks, setCoinPacks] = useState<CoinStorePack[]>(packBoot.packs);
  const [coinPacksLoading, setCoinPacksLoading] = useState(packBoot.loading);
  const [paymentStatus, setPaymentStatus] = useState<string | null>(null);
  const coinPacksRef = useRef(coinPacks);
  coinPacksRef.current = coinPacks;
  const isHomePage = appPath === "/";
  const needsCoinPacks = isCoinsPage || isHomePage || showCoins;

  useEffect(() => {
    clearChunkReloadFlag();
  }, []);

  const homeSectionRef = useRef("");
  useEffect(() => {
    if (appPath !== "/") {
      homeSectionRef.current = "";
      return;
    }
    const raw = location.hash.startsWith("#") ? location.hash.slice(1) : "";
    let id = "";
    try {
      id = decodeURIComponent(raw);
    } catch {
      id = "";
    }
    const behavior = scrollBehavior();
    if (id === "explore" || id === "pricing") {
      homeSectionRef.current = id;
      const timer = window.setTimeout(() => {
        document.getElementById(id)?.scrollIntoView({ behavior, block: "start" });
      }, 80);
      return () => window.clearTimeout(timer);
    }
    if (homeSectionRef.current) {
      window.scrollTo({ top: 0, behavior });
    }
    homeSectionRef.current = "";
  }, [appPath, location.hash]);

  useEffect(() => {
    const existing = document.getElementById("znw-org-jsonld");
    if (isAppShellPath(appPath)) {
      existing?.remove();
      return;
    }
    if (existing) return;
    const script = document.createElement("script");
    script.id = "znw-org-jsonld";
    script.type = "application/ld+json";
    script.text = JSON.stringify(ORGANIZATION_JSON_LD);
    document.head.appendChild(script);
  }, [appPath]);

  useEffect(() => {
    document.documentElement.classList.toggle(
      "znw-campaign-lock",
      isCampaignPage,
    );
    return () => {
      document.documentElement.classList.remove("znw-campaign-lock");
    };
  }, [isCampaignPage]);

  useEffect(() => {
    if (!isCampaignPage) return;
    persistWebCallLoginOption(location.search);
  }, [isCampaignPage, location.search]);

  useEffect(() => {
    if (isCoinsPage || isCoinHistoryPage) return;
    window.__ZNW?.ensureFontAwesome?.();
  }, [isCoinsPage, isCoinHistoryPage]);

  useEffect(() => {
    let hasSentPageView = false;
    const sendPageViewOnce = () => {
      if (hasSentPageView || typeof window.fbq !== "function") return;
      sendMetaPixelPageView(organisationId);
      hasSentPageView = true;
    };

    sendPageViewOnce();
    if (hasSentPageView) return;

    const poll = window.setInterval(() => {
      sendPageViewOnce();
      if (hasSentPageView) window.clearInterval(poll);
    }, 250);
    const giveUp = window.setTimeout(() => window.clearInterval(poll), 4000);
    return () => {
      window.clearInterval(poll);
      window.clearTimeout(giveUp);
    };
  }, [organisationId, location.pathname]);

  const coinPackRequestRef = useRef(0);
  const loadCoinPacks = useCallback(
    async (options?: { silent?: boolean; clearOnMiss?: boolean }) => {
      const request = ++coinPackRequestRef.current;
      const token = resolvePageAuthToken(location.search, organisationId);
      const cached = readCachedCoinPacks(organisationId, token);
      if (cached != null) {
        setCoinPacks(cached);
        setCoinPacksLoading(false);
      } else {
        if (options?.clearOnMiss) setCoinPacks([]);
        if (!options?.silent) setCoinPacksLoading(true);
      }

      try {
        const packs = await fetchCoinPackDetails(
          organisationId,
          location.search,
        );
        if (request !== coinPackRequestRef.current) return;
        setCoinPacks(packs);
      } catch (err) {
        if (isStaleCatalogFetch(err) || request !== coinPackRequestRef.current) {
          return;
        }
        if (
          request === coinPackRequestRef.current &&
          cached == null &&
          !options?.silent
        ) {
          setCoinPacks([]);
        }
      } finally {
        if (request === coinPackRequestRef.current) setCoinPacksLoading(false);
      }
    },
    [organisationId, location.search],
  );

  const packScopeRef = useRef(
    `${organisationId}:${tokenFingerprint(
      resolvePageAuthToken(location.search, organisationId),
    )}`,
  );
  // Fetch coin packs for home / coins / overlay only (skip campaign, legal, WebView extras)
  useEffect(() => {
    if (!needsCoinPacks) {
      setCoinPacksLoading(false);
      return;
    }
    const scope = `${organisationId}:${tokenFingerprint(
      resolvePageAuthToken(location.search, organisationId),
    )}`;
    const scopeChanged = packScopeRef.current !== scope;
    packScopeRef.current = scope;
    void loadCoinPacks({
      silent: !scopeChanged && coinPacksRef.current.length > 0,
      clearOnMiss: scopeChanged,
    });
  }, [isLoggedIn, loadCoinPacks, needsCoinPacks, organisationId, location.search]);

  // After a coin payment, drop the cached catalog and read it again.
  useEffect(() => {
    setRefreshCoinPacksCallback(() => {
      const auth = resolvePageAuthToken(location.search, organisationId);
      bustCoinStoreCatalogCache(organisationId, auth);
      void loadCoinPacks({ silent: true, clearOnMiss: true });
    });
    return () => {
      setRefreshCoinPacksCallback(null);
    };
  }, [loadCoinPacks, location.search, organisationId]);

  // Check JWT changes after CoinStore closes
  useEffect(() => {
    const check = () => setIsLoggedIn(hasAnyJwtInStorage());
    if (!showLogin && !showCoins) check();
  }, [showLogin, showCoins]);

  // Set up payment status callback
  useEffect(() => {
    setPaymentStatusCallback((status: string) => {
      setPaymentStatus(status);
    });
    return () => {
      setPaymentStatusCallback(() => {});
    };
  }, []);

  // Logout clears JWT
  const handleLogout = () => {
    clearAllJwtStorage();
    clearAllApiCache();
    setIsLoggedIn(false);
    setShowLogin(false);
    setShowCoins(false);
  };

  return (
    <div
      className={`text-brand-text font-sans ${
        isCampaignPage
          ? "h-full max-h-full overflow-hidden overscroll-none"
          : isWelcomeBackOfferPage
            ? "flex h-dvh max-h-dvh flex-col overflow-hidden sm:h-auto sm:max-h-none sm:min-h-dvh sm:overflow-y-auto"
            : isQuickRechargeCoinsPage &&
                !isBiffleOrganisationId(organisationId)
              ? ""
              : isQuickRechargeCoinsPage
                ? "h-dvh max-h-dvh overflow-hidden bg-transparent"
            : isCoinsPage || isCoinHistoryPage
              ? ""
              : "min-h-screen"
      }`}
    >
      <MarketingDocumentMeta />
      {!isCoinsPage &&
        !isCoinHistoryPage &&
        !isSubscriptionsPage &&
        !isCampaignPage &&
        !isWelcomeBackOfferPage &&
        !isFbRedirectPage &&
        !isPaymentStatusPage && (
          <Header
            setShowLogin={setShowLogin}
            setShowCoins={setShowCoins}
            isLoggedIn={isLoggedIn}
            onLogout={handleLogout}
            organisationId={organisationId}
          />
        )}

      <Suspense
        fallback={
          isCoinsPage ? (
            <CoinStoreSkeleton
              isBiffle={isBiffleOrganisationId(organisationId)}
              quickRecharge={isQuickRechargeCoinsPage}
            />
          ) : isWelcomeBackOfferPage ? (
            <WelcomeBackOfferSkeleton />
          ) : isSubscriptionsPage ? (
            hasQueryAuth ? (
              <SubscriptionsSkeleton showPaymentMethods={isCampaignQuery} />
            ) : null
          ) : isCampaignPage ? (
            <div className="flex h-full min-h-dvh items-center justify-center bg-white">
              <div className="h-8 w-8 animate-spin rounded-full border-2 border-neutral-200 border-t-neutral-700" />
            </div>
          ) : null
        }
      >
      <Routes>
        <Route
          path="/"
          element={
            <>
              <HomeLead
                setShowLogin={setShowLogin}
                setShowCoins={setShowCoins}
              />
              <ExploreSection />
              <HowItWorks />
              <TrainedSection />
              <WhyDifferent />
              <CreatorTeaser />
              <CoinSection
                setShowCoins={setShowCoins}
                setShowLogin={setShowLogin}
                coinPacks={coinPacks}
                organisationId={organisationId}
              />
              <SafetySection />
              <GetAppSection setShowLogin={setShowLogin} />
            </>
          }
        />
        <Route
          path="/coins/history"
          element={<CoinHistory />}
        />
        <Route
          path="/coins"
          element={
            <CoinsPage
              key={coinStoreSessionKey(organisationId, location.search)}
              setShowCoins={setShowCoins}
              setShowLogin={setShowLogin}
              coinPacks={coinPacks}
              coinPacksLoading={coinPacksLoading}
              organisationId={organisationId}
            />
          }
        />
        <Route path="/about" element={<About setShowLogin={setShowLogin} />} />
        <Route path="/creators" element={<Creators />} />
        <Route path="/explore" element={<PreserveSearchRedirect pathname="/" hash="explore" />} />
        <Route
          path="/pricing"
          element={
            <PricingPage
              setShowCoins={setShowCoins}
              setShowLogin={setShowLogin}
              coinPacks={coinPacks}
              organisationId={organisationId}
            />
          }
        />
        <Route path="/child-safety" element={<ChildSafety />} />
        <Route path="/contact" element={<Contact />} />
        <Route path="/safety" element={<Safety />} />
        <Route path="/guidelines" element={<Guidelines />} />
        <Route path="/privacy" element={<Privacy />} />
        <Route path="/terms" element={<Terms />} />
        <Route path="/refund" element={<Refund />} />
        <Route path="/child-safety-standards" element={<ChildSafety />} />
        <Route
          path="/subscriptions"
          element={<Subscriptions setShowLogin={setShowLogin} />}
        />
        <Route
          path="/campaign"
          element={
            <Campaign
              organisationId={organisationId}
              setShowLogin={setShowLogin}
              loginOpen={showLogin}
            />
          }
        />
        <Route
          path="/campaign/language"
          element={
            <CampaignLanguage
              organisationId={organisationId}
              setShowLogin={setShowLogin}
            />
          }
        />
        <Route
          path="/campaign/call"
          element={
            <WebCallCampaign
              organisationId={organisationId}
              setShowLogin={setShowLogin}
              createOrderAndInitiatePayment={createOrderAndInitiatePayment}
            />
          }
        />
        <Route
          path="/campaign/call/language"
          element={
            <WebCallLanguage
              organisationId={organisationId}
              setShowLogin={setShowLogin}
            />
          }
        />
        <Route
          path="/campaign/call/gender"
          element={
            <WebCallGender
              organisationId={organisationId}
              setShowLogin={setShowLogin}
            />
          }
        />
        <Route
          path="/campaign/call/incoming"
          element={
            <WebCallIncoming
              organisationId={organisationId}
              setShowLogin={setShowLogin}
            />
          }
        />
        <Route
          path="/campaign/call/room"
          element={
            <WebCallRoom
              organisationId={organisationId}
              setShowLogin={setShowLogin}
              createOrderAndInitiatePayment={createOrderAndInitiatePayment}
            />
          }
        />
        <Route
          path="/welcome-back-offer"
          element={
            <WelcomeBackOffer
              organisationId={organisationId}
              createOrderAndInitiatePayment={createOrderAndInitiatePayment}
              onPaymentStatus={setPaymentStatus}
            />
          }
        />
        <Route path="/fb-redirect" element={<FBRedirect />} />
        <Route path="/payment-status" element={<PaymentStatus />} />
      </Routes>
      </Suspense>

      {!isCoinsPage &&
        !isCoinHistoryPage &&
        !isSubscriptionsPage &&
        !isCampaignPage &&
        !isWelcomeBackOfferPage &&
        !isFbRedirectPage &&
        !isPaymentStatusPage && <Footer />}

      {(showCoins || showLogin) && (
        <CoinStore
          onClose={() => {
            setShowCoins(false);
            setShowLogin(false);
          }}
          initialStep={showLogin ? "login" : "store"}
          coinPacks={coinPacks}
          organisationId={organisationId}
        />
      )}

      {paymentStatus && (
        <PaymentStatusPopup
          status={paymentStatus}
          onClose={() => setPaymentStatus(null)}
          cheebo={isCheeboApp(organisationId)}
          presentation={
            !isBiffleOrganisationId(organisationId) &&
            (paymentStatus === "SUCCESS" || paymentStatus === "FAILED")
              ? "sheet"
              : "dialog"
          }
        />
      )}
    </div>
  );
};

const PreserveSearchRedirect = ({
  pathname,
  hash,
}: {
  pathname: string;
  hash?: string;
}) => {
  const location = useLocation();
  return <Navigate replace to={{ pathname, hash, search: location.search }} />;
};

const TrailingSlashGate = () => {
  const location = useLocation();
  if (location.pathname.length > 1 && /\/+$/.test(location.pathname)) {
    return (
      <Navigate
        replace
        to={`${location.pathname.replace(/\/+$/, "")}${location.search}${location.hash}`}
      />
    );
  }
  return <Layout />;
};

const App = () => (
  <AppErrorBoundary>
    <BrowserRouter>
      <TrailingSlashGate />
    </BrowserRouter>
  </AppErrorBoundary>
);

const appRootEl = document.getElementById("root");
if (!appRootEl) {
  throw new Error("Root element #root not found");
}
installTapFadeFeedback();
const appRoot = createRoot(appRootEl);
appRoot.render(<App />);
