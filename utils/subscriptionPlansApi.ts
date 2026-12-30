import { appHeaders } from "./appIdFromUrl.ts";
import type { SubscriptionPlan } from "../components/CoinStoreMobile.tsx";
import {
  HIDDEN_FREE_TRIAL_OFFER,
  parseFreeTrialOffer,
  parseTrialSurfaceFlags,
  withTrialMandatePlanId,
} from "./freeTrialOffer.ts";
import {
  highlightedSubscriptionIdFrom,
  normalizeSubscriptionPlan,
  parseSubscriptionPacksResponse,
  plansFromPayload,
  subscriptionPlansForStore,
  type CoinStoreSubscriptionPlans,
  type SubscriptionPacksApiResponse,
} from "./subscriptionPacksPayload.ts";
import {
  beginCatalogFetch,
  catalogFetchIsCurrent,
  StaleCatalogFetch,
} from "./catalogFetchEpoch.ts";
import { isBiffleOrganisationId } from "./organisationIdFromUrl.ts";
import { HOST } from "./host.ts";
import { headerSafeToken } from "./headerSafeToken.ts";
import {
  SUBSCRIPTION_PACKS_CACHE_TTL_MS,
  apiCacheStorageKey,
  clearApiCache,
  readApiCache,
  takeBootPrefetchJson,
  writeApiCache,
} from "./webviewApiCache.ts";

export type { CoinStoreSubscriptionPlans };
export { parseSubscriptionPacksResponse };

function subscriptionPacksCacheKey(
  organisationId: string,
  token: string | null,
): string {
  return apiCacheStorageKey("subPacks", organisationId, token);
}

function isFinitePlanId(id: unknown): id is number {
  return typeof id === "number" && Number.isFinite(id);
}

function cachedPlansFromStorage(
  cached: CoinStoreSubscriptionPlans,
  organisationId: string,
): CoinStoreSubscriptionPlans | null {
  if (!Array.isArray(cached.subscriptionPlanIds)) return null;
  const legacyTrial = !isBiffleOrganisationId(organisationId);
  const storedKind = cached.freeTrialOffer?.offerKind;
  // A Zintle cache written as the Biffle sequence has already dropped the trial id.
  if (legacyTrial && storedKind && storedKind !== "legacy") return null;
  const subscriptionPlanIds = cached.subscriptionPlanIds.filter(isFinitePlanId);
  const freeTrialOffer = parseFreeTrialOffer(cached.freeTrialOffer, {
    legacyOnly: legacyTrial,
  });
  const coinIntro =
    freeTrialOffer.offerKind === "coin_pack" &&
    freeTrialOffer.eligible &&
    freeTrialOffer.introCoinPack != null;
  if (subscriptionPlanIds.length === 0 && !coinIntro) return null;

  const featuredWeeklyPlan = cached.featuredWeeklyPlan
    ? normalizeSubscriptionPlan(cached.featuredWeeklyPlan)
    : null;
  const basicWeeklyPlan = cached.basicWeeklyPlan
    ? normalizeSubscriptionPlan(cached.basicWeeklyPlan)
    : null;
  const cachedPlans = (cached as { plans?: unknown }).plans;
  const plans = Array.isArray(cachedPlans)
    ? subscriptionPlansForStore(
        cachedPlans
          .map(normalizeSubscriptionPlan)
          .filter((plan): plan is SubscriptionPlan => plan != null),
      )
    : subscriptionPlansForStore(
        [featuredWeeklyPlan, basicWeeklyPlan].filter(
          (plan): plan is SubscriptionPlan => plan != null,
        ),
      );
  const flags = parseTrialSurfaceFlags(cached);
  const ids = withTrialMandatePlanId(
    subscriptionPlanIds,
    flags.showInCoinstore,
    flags.showInQuickCoinstore,
    freeTrialOffer,
  );
  if (!featuredWeeklyPlan) {
    if (!coinIntro) {
      const trialId = ids.find((id) => id === freeTrialOffer.planId);
      if (trialId == null || !freeTrialOffer.eligible) return null;
    }
  } else if (!ids.includes(featuredWeeklyPlan.id)) {
    return null;
  }
  if (basicWeeklyPlan && !ids.includes(basicWeeklyPlan.id)) {
    return null;
  }

  return {
    featuredWeeklyPlan,
    basicWeeklyPlan,
    plans,
    subscriptionPlanIds: ids,
    ...flags,
    freeTrialOffer,
    highlightedSubscriptionId: highlightedSubscriptionIdFrom(
      (cached as { highlightedSubscriptionId?: unknown }).highlightedSubscriptionId,
    ),
  };
}

export function readCachedSubscriptionPlans(
  token: string,
  organisationId: string,
): CoinStoreSubscriptionPlans | null {
  const jwtToken = headerSafeToken(token);
  if (!jwtToken) return null;
  const cached = readApiCache<CoinStoreSubscriptionPlans>(
    subscriptionPacksCacheKey(organisationId, jwtToken),
    SUBSCRIPTION_PACKS_CACHE_TTL_MS,
  );
  if (!cached) return null;
  return cachedPlansFromStorage(cached, organisationId);
}

export const EMPTY_COIN_STORE_PLANS: CoinStoreSubscriptionPlans = {
  featuredWeeklyPlan: null,
  basicWeeklyPlan: null,
  plans: [],
  subscriptionPlanIds: [],
  showInCoinstore: false,
  showInQuickCoinstore: false,
  freeTrialOffer: HIDDEN_FREE_TRIAL_OFFER,
  highlightedSubscriptionId: null,
};

export function clearCachedSubscriptionPlans(
  organisationId: string,
  token: string | null,
): void {
  const jwtToken = headerSafeToken(token);
  clearApiCache(subscriptionPacksCacheKey(organisationId, jwtToken));
}

function rememberSubscriptionPlans(
  organisationId: string,
  token: string | null,
  plans: CoinStoreSubscriptionPlans,
): void {
  const keepCoinIntro =
    plans.freeTrialOffer.offerKind === "coin_pack" &&
    plans.freeTrialOffer.eligible;
  if (!token || (plans.subscriptionPlanIds.length === 0 && !keepCoinIntro)) {
    return;
  }
  writeApiCache(
    subscriptionPacksCacheKey(organisationId, token),
    plans,
  );
}

/**
 * Reuses the HTML-boot prefetch (`window.__ZNW_SUBSCRIPTION_PACKS`) when present.
 * Keep the prefetch URL in `znw-boot.js` in sync with `HOST` in `utils/host.ts`.
 */
export async function fetchSubscriptionPlans(
  token: string,
  organisationId: string,
  signal?: AbortSignal,
): Promise<CoinStoreSubscriptionPlans> {
  if (signal?.aborted) throw new DOMException("Aborted", "AbortError");
  const started = beginCatalogFetch();
  const jwtToken = headerSafeToken(token);
  const pre =
    typeof window !== "undefined" ? window.__ZNW_SUBSCRIPTION_PACKS : undefined;
  const boot = await takeBootPrefetchJson<SubscriptionPacksApiResponse>(
    pre,
    organisationId,
    Boolean(jwtToken),
  );
  if (!catalogFetchIsCurrent(started)) throw new StaleCatalogFetch();
  if (boot?.ok) {
    const plans = plansFromPayload(boot.json, {
      legacyTrial: !isBiffleOrganisationId(organisationId),
    });
    if (!catalogFetchIsCurrent(started)) throw new StaleCatalogFetch();
    rememberSubscriptionPlans(organisationId, jwtToken, plans);
    return plans;
  }

  const response = await fetch(
    `${HOST}/api/v1/monetization/plans/subscription-packs/`,
    {
      method: "GET",
      headers: {
        "Content-Type": "application/json",
        ...(jwtToken ? { Authorization: `Bearer ${jwtToken}` } : {}),
        ...appHeaders(organisationId),
      },
      signal,
    },
  );
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const json = (await response.json()) as SubscriptionPacksApiResponse;
  const plans = plansFromPayload(json, {
    legacyTrial: !isBiffleOrganisationId(organisationId),
  });
  if (signal?.aborted) throw new DOMException("Aborted", "AbortError");
  if (!catalogFetchIsCurrent(started)) throw new StaleCatalogFetch();
  rememberSubscriptionPlans(organisationId, jwtToken, plans);
  return plans;
}
