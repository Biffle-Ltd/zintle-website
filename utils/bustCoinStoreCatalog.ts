import { retireInFlightCatalogFetches } from "./catalogFetchEpoch.ts";
import { clearCachedCoinPacks } from "./coinPacksApi.ts";
import { clearCachedSubscriptionPlans } from "./subscriptionPlansApi.ts";
import { discardBootPrefetch } from "./webviewApiCache.ts";

/** Drop boot prefetch and both catalog caches so the next read cannot replay them. */
export function bustCoinStoreCatalogCache(
  organisationId: string,
  token: string | null,
): void {
  retireInFlightCatalogFetches();
  if (typeof window !== "undefined") {
    discardBootPrefetch(window.__ZNW_COIN_PACKS);
    discardBootPrefetch(window.__ZNW_SUBSCRIPTION_PACKS);
  }
  clearCachedCoinPacks(organisationId, token);
  clearCachedSubscriptionPlans(organisationId, token);
}
