import { appHeaders } from "./appIdFromUrl.ts";
import type { CoinStorePack } from "../components/CoinStoreMobile.tsx";
import {
  cachedPackHasCatalogTotals,
  isPurchasableCatalogPack,
  mapCatalogCoinPack,
  markBannerCoinPack,
  type CatalogCoinPackRow,
} from "./coinStoreOffer.ts";
import {
  beginCatalogFetch,
  catalogFetchIsCurrent,
  StaleCatalogFetch,
} from "./catalogFetchEpoch.ts";
import { HOST } from "./host.ts";
import { resolvePageAuthToken } from "./authStorage.ts";
import {
  COIN_PACKS_CACHE_TTL_MS,
  apiCacheStorageKey,
  clearApiCache,
  readApiCache,
  takeBootPrefetchJson,
  writeApiCache,
} from "./webviewApiCache.ts";

export type CoinPackApiRow = CatalogCoinPackRow & {
  is_active?: boolean;
};

export const mapCoinPack = (p: CoinPackApiRow): CoinStorePack =>
  mapCatalogCoinPack(p);

type CoinPacksApiResponse = {
  success?: boolean;
  data?: CoinPackApiRow[];
  highlighted_product_id?: unknown;
};

function parsePacksPayload(data: CoinPacksApiResponse): CoinStorePack[] | null {
  if (!data.success || !Array.isArray(data.data)) return null;
  const packs = data.data
    .filter((p) => p.is_active)
    .map((p) => mapCoinPack(p))
    .filter(isPurchasableCatalogPack);
  return markBannerCoinPack(packs, data.highlighted_product_id);
}

function coinPacksCacheKey(
  organisationId: string,
  token: string | null,
): string {
  return apiCacheStorageKey("packs", organisationId, token);
}

function isValidCachedPack(row: unknown): row is CoinStorePack {
  if (!row || typeof row !== "object") return false;
  const pack = row as CoinStorePack;
  return (
    typeof pack.id === "number" &&
    Number.isFinite(pack.id) &&
    typeof pack.coins === "number" &&
    Number.isFinite(pack.coins) &&
    typeof pack.price === "number" &&
    Number.isFinite(pack.price) &&
    cachedPackHasCatalogTotals(pack)
  );
}

export function clearCachedCoinPacks(
  organisationId: string,
  token: string | null,
): void {
  clearApiCache(coinPacksCacheKey(organisationId, token));
}

/** `null` = cache miss. `[]` = confirmed empty catalog. */
export function readCachedCoinPacks(
  organisationId: string,
  token: string | null,
): CoinStorePack[] | null {
  const packs = readApiCache<CoinStorePack[]>(
    coinPacksCacheKey(organisationId, token),
    COIN_PACKS_CACHE_TTL_MS,
  );
  if (!Array.isArray(packs)) return null;
  if (packs.length === 0) return packs;
  return packs.every(isValidCachedPack) ? packs : null;
}

function rememberCoinPacks(
  organisationId: string,
  token: string | null,
  packs: CoinStorePack[],
): CoinStorePack[] {
  writeApiCache(coinPacksCacheKey(organisationId, token), packs);
  return packs;
}

/**
 * Reuses the HTML-boot prefetch (`window.__ZNW_COIN_PACKS`) when the org matches,
 * so the WebView `/coins` request starts before the React bundle parses.
 * Keep the prefetch URL in `znw-boot.js` in sync with `HOST` in `utils/host.ts`.
 */
function commitCatalogPacks(
  started: number,
  organisationId: string,
  jwtToken: string | null,
  packs: CoinStorePack[] | null,
): CoinStorePack[] {
  if (!catalogFetchIsCurrent(started)) throw new StaleCatalogFetch();
  if (!packs) return [];
  return rememberCoinPacks(organisationId, jwtToken, packs);
}

export async function fetchCoinPackDetails(
  organisationId: string,
  search: string,
): Promise<CoinStorePack[]> {
  const started = beginCatalogFetch();
  const jwtToken = resolvePageAuthToken(search, organisationId);
  const hasAuth = Boolean(jwtToken);

  const boot = await takeBootPrefetchJson<CoinPacksApiResponse>(
    typeof window !== "undefined" ? window.__ZNW_COIN_PACKS : undefined,
    organisationId,
    hasAuth,
  );
  if (!catalogFetchIsCurrent(started)) throw new StaleCatalogFetch();
  if (boot?.ok) {
    const packs = parsePacksPayload(boot.json);
    if (packs) {
      return commitCatalogPacks(started, organisationId, jwtToken, packs);
    }
  }

  const r = await fetch(
    `${HOST}/api/v1.2/creator_center/details/get-coin-pack-details/`,
    {
      headers: {
        ...(jwtToken ? { Authorization: `Bearer ${jwtToken}` } : {}),
        ...appHeaders(organisationId),
      },
    },
  );
  if (!r.ok) {
    throw new Error(`Coin pack fetch failed: ${r.status}`);
  }
  const data = (await r.json()) as CoinPacksApiResponse;
  const packs = parsePacksPayload(data);
  // Invalid payload: same as before — empty catalog, do not cache garbage.
  return commitCatalogPacks(started, organisationId, jwtToken, packs);
}
