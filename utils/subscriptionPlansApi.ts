import type { SubscriptionPlan } from "../components/CoinStoreMobile.tsx";
import {
  HIDDEN_FREE_TRIAL_OFFER,
  parseFreeTrialOffer,
  parseTrialSurfaceFlags,
  withTrialMandatePlanId,
  type FreeTrialOffer,
} from "./freeTrialOffer.ts";
import { HOST } from "./host.ts";
import { headerSafeToken } from "./headerSafeToken.ts";
import {
  SUBSCRIPTION_PACKS_CACHE_TTL_MS,
  apiCacheStorageKey,
  readApiCache,
  takeBootPrefetchJson,
  writeApiCache,
} from "./webviewApiCache.ts";

export type CoinStoreSubscriptionPlans = {
  featuredWeeklyPlan: SubscriptionPlan | null;
  basicWeeklyPlan: SubscriptionPlan | null;
  /** Every plan from subscription-packs, highest price first. */
  plans: SubscriptionPlan[];
  subscriptionPlanIds: number[];
  showInCoinstore: boolean;
  showInQuickCoinstore: boolean;
  freeTrialOffer: FreeTrialOffer;
};

type SubscriptionPacksApiResponse = {
  data?: {
    plans?: unknown[];
    show_in_coinstore?: unknown;
    show_in_quick_coinstore?: unknown;
    free_trial_offer?: unknown;
  };
};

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
): CoinStoreSubscriptionPlans | null {
  if (!Array.isArray(cached.subscriptionPlanIds)) return null;
  const subscriptionPlanIds = cached.subscriptionPlanIds.filter(isFinitePlanId);
  if (subscriptionPlanIds.length === 0) return null;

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
  const freeTrialOffer = parseFreeTrialOffer(cached.freeTrialOffer);
  const ids = withTrialMandatePlanId(
    subscriptionPlanIds,
    flags.showInCoinstore,
    flags.showInQuickCoinstore,
    freeTrialOffer,
  );
  if (!featuredWeeklyPlan) {
    const trialId = ids.find((id) => id === freeTrialOffer.planId);
    if (trialId == null || !freeTrialOffer.eligible) return null;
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
  return cachedPlansFromStorage(cached);
}

export const EMPTY_COIN_STORE_PLANS: CoinStoreSubscriptionPlans = {
  featuredWeeklyPlan: null,
  basicWeeklyPlan: null,
  plans: [],
  subscriptionPlanIds: [],
  showInCoinstore: false,
  showInQuickCoinstore: false,
  freeTrialOffer: HIDDEN_FREE_TRIAL_OFFER,
};

function rememberSubscriptionPlans(
  organisationId: string,
  token: string | null,
  plans: CoinStoreSubscriptionPlans,
): void {
  if (!token || plans.subscriptionPlanIds.length === 0) return;
  writeApiCache(
    subscriptionPacksCacheKey(organisationId, token),
    plans,
  );
}

function normalizeSubscriptionPlan(raw: unknown): SubscriptionPlan | null {
  if (!raw || typeof raw !== "object") return null;
  const plan = raw as Record<string, unknown>;
  const id = typeof plan.id === "number" ? plan.id : null;
  if (id == null) return null;

  const priceRaw = plan.price;
  const price =
    typeof priceRaw === "number"
      ? priceRaw
      : typeof priceRaw === "string"
        ? parseFloat(priceRaw)
        : NaN;
  if (!Number.isFinite(price)) return null;

  return {
    id,
    plan_name: String(plan.plan_name ?? ""),
    plan_description:
      typeof plan.plan_description === "string"
        ? plan.plan_description
        : undefined,
    price,
    plan_duration:
      typeof plan.plan_duration === "number" ? plan.plan_duration : 0,
    coin_value:
      typeof plan.coin_value === "number" ? plan.coin_value : undefined,
    subscription_id:
      typeof plan.subscription_id === "string"
        ? plan.subscription_id
        : undefined,
  };
}

function subscriptionPlansForStore(
  plans: SubscriptionPlan[],
): SubscriptionPlan[] {
  const seen = new Set<number>();
  return [...plans]
    .filter((plan) => Number.isFinite(plan.price))
    .sort((a, b) => b.price - a.price || a.id - b.id)
    .filter((plan) => {
      if (seen.has(plan.id)) return false;
      seen.add(plan.id);
      return true;
    });
}

function partitionCoinStoreSubscriptionPlans(
  plans: SubscriptionPlan[],
): Pick<CoinStoreSubscriptionPlans, "featuredWeeklyPlan" | "basicWeeklyPlan"> {
  const sorted = [...plans].sort((a, b) => b.price - a.price);
  return {
    featuredWeeklyPlan: sorted[0] ?? null,
    basicWeeklyPlan: sorted[1] ?? null,
  };
}

function plansFromPayload(
  json: SubscriptionPacksApiResponse,
): CoinStoreSubscriptionPlans {
  const rawPlans: unknown[] = json?.data?.plans ?? [];
  const plans = subscriptionPlansForStore(
    rawPlans
      .map(normalizeSubscriptionPlan)
      .filter((plan): plan is SubscriptionPlan => plan != null),
  );
  const { featuredWeeklyPlan, basicWeeklyPlan } =
    partitionCoinStoreSubscriptionPlans(plans);
  const data = json?.data;
  const flags = parseTrialSurfaceFlags({
    show_in_coinstore: data?.show_in_coinstore,
    show_in_quick_coinstore: data?.show_in_quick_coinstore,
  });
  const freeTrialOffer = parseFreeTrialOffer(data?.free_trial_offer);
  return {
    featuredWeeklyPlan,
    basicWeeklyPlan,
    plans,
    subscriptionPlanIds: withTrialMandatePlanId(
      plans.map((plan) => plan.id),
      flags.showInCoinstore,
      flags.showInQuickCoinstore,
      freeTrialOffer,
    ),
    ...flags,
    freeTrialOffer,
  };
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
  const jwtToken = headerSafeToken(token);
  const pre =
    typeof window !== "undefined" ? window.__ZNW_SUBSCRIPTION_PACKS : undefined;
  const boot = await takeBootPrefetchJson<SubscriptionPacksApiResponse>(
    pre,
    organisationId,
    Boolean(jwtToken),
  );
  if (boot?.ok) {
    const plans = plansFromPayload(boot.json);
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
        "X-Organisation-ID": organisationId,
      },
      signal,
    },
  );
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const json = (await response.json()) as SubscriptionPacksApiResponse;
  const plans = plansFromPayload(json);
  rememberSubscriptionPlans(organisationId, jwtToken, plans);
  return plans;
}
