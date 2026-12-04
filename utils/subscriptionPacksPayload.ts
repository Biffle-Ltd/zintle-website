import type { SubscriptionPlan } from "../components/CoinStoreMobile.tsx";
import {
  parseFreeTrialOffer,
  parseTrialSurfaceFlags,
  withTrialMandatePlanId,
  type FreeTrialOffer,
} from "./freeTrialOffer.ts";

export type CoinStoreSubscriptionPlans = {
  featuredWeeklyPlan: SubscriptionPlan | null;
  basicWeeklyPlan: SubscriptionPlan | null;
  /** Every plan from subscription-packs, highest price first. */
  plans: SubscriptionPlan[];
  subscriptionPlanIds: number[];
  showInCoinstore: boolean;
  showInQuickCoinstore: boolean;
  freeTrialOffer: FreeTrialOffer;
  /** `subscription_id` to highlight. Null before the one-time pack is paid. */
  highlightedSubscriptionId: string | null;
};

export type SubscriptionPacksApiResponse = {
  data?: {
    plans?: unknown[];
    show_in_coinstore?: unknown;
    show_in_quick_coinstore?: unknown;
    free_trial_offer?: unknown;
    highlighted_subscription_id?: unknown;
  };
};

export function highlightedSubscriptionIdFrom(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const text = value.trim();
  return text ? text : null;
}

export function normalizeSubscriptionPlan(raw: unknown): SubscriptionPlan | null {
  if (!raw || typeof raw !== "object") return null;
  const plan = raw as Record<string, unknown>;
  const id = typeof plan.id === "number" && Number.isInteger(plan.id) ? plan.id : null;
  if (id == null) return null;

  const priceRaw = plan.price;
  const price =
    typeof priceRaw === "number"
      ? priceRaw
      : typeof priceRaw === "string"
        ? parseFloat(priceRaw)
        : NaN;
  if (!Number.isFinite(price)) return null;

  const subscriptionId = highlightedSubscriptionIdFrom(plan.subscription_id);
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
    ...(subscriptionId ? { subscription_id: subscriptionId } : {}),
  };
}

export function subscriptionPlansForStore(
  plans: SubscriptionPlan[],
): SubscriptionPlan[] {
  const seen = new Set<string>();
  return [...plans]
    .filter((plan) => Number.isFinite(plan.price))
    .sort((a, b) => b.price - a.price || a.id - b.id)
    .filter((plan) => {
      const key = (plan.subscription_id ?? "").trim() || `#${plan.id}`;
      if (seen.has(key)) return false;
      seen.add(key);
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

export function plansFromPayload(
  json: SubscriptionPacksApiResponse,
  options?: { legacyTrial?: boolean },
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
  const freeTrialOffer = parseFreeTrialOffer(data?.free_trial_offer, {
    legacyOnly: options?.legacyTrial === true,
  });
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
    highlightedSubscriptionId: highlightedSubscriptionIdFrom(
      data?.highlighted_subscription_id,
    ),
  };
}

/** Every plan in `data.plans`, plus the highlight id. Never adds a missing plan. */
export function parseSubscriptionPacksResponse(
  json: unknown,
  options?: { legacyTrial?: boolean },
): CoinStoreSubscriptionPlans {
  if (!json || typeof json !== "object") return plansFromPayload({}, options);
  return plansFromPayload(json as SubscriptionPacksApiResponse, options);
}
