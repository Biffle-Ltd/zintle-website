/** Meta ad URL parameters that the landing page forwards to `fb_redirect`. */
export const AD_PARAM_KEYS = [
  "campaign_id",
  "campaign_name",
  "adset_id",
  "adset_name",
  "ad_id",
  "ad_name",
] as const;

export type AdParams = Partial<Record<(typeof AD_PARAM_KEYS)[number], string>>;

function cleanAdParam(value: string | null): string {
  const trimmed = value?.trim() ?? "";
  // `{{campaign.id}}` reaches us when Meta did not fill the macro in.
  return trimmed.includes("{{") ? "" : trimmed;
}

/**
 * Ad parameters on a landing URL for the click `clickId`.
 * A URL that carries a different fbclid describes another click and gives nothing.
 * Older ad links name the campaign `meta_campaign_id`.
 */
export function readAdParamsFromSearch(search: string, clickId: string): AdParams {
  const params = new URLSearchParams(
    search.startsWith("?") ? search.slice(1) : search,
  );
  const urlClickId = params.get("fbclid")?.trim() ?? "";
  if (urlClickId && urlClickId !== clickId) return {};

  const found: AdParams = {};
  for (const key of AD_PARAM_KEYS) {
    const value = cleanAdParam(params.get(key));
    if (value) found[key] = value;
  }
  if (!found.campaign_id) {
    const legacy = cleanAdParam(params.get("meta_campaign_id"));
    if (legacy) found.campaign_id = legacy;
  }
  return found;
}

export type AdParamsStore = Pick<Storage, "getItem" | "setItem">;

/** Keeps only the known ad parameters that hold a non-empty string. */
function pickAdParams(value: unknown): AdParams {
  const picked: AdParams = {};
  if (!value || typeof value !== "object") return picked;
  const record = value as Record<string, unknown>;
  for (const key of AD_PARAM_KEYS) {
    const entry = record[key];
    if (typeof entry === "string" && entry) picked[key] = entry;
  }
  return picked;
}

/**
 * Ad parameters for one click. Parameters found on the URL are saved under
 * `clickKey` and returned. With none on the URL, the saved copy is returned.
 * An unreadable or read-only store is treated as empty.
 */
export function rememberAdParams(
  store: AdParamsStore,
  storageKey: string,
  clickKey: string,
  fromUrl: AdParams,
): AdParams {
  let saved: Record<string, unknown> = {};
  try {
    const parsed: unknown = JSON.parse(store.getItem(storageKey) || "{}");
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      saved = parsed as Record<string, unknown>;
    }
  } catch {
    /* unreadable: start over */
  }

  const fresh = pickAdParams(fromUrl);
  if (Object.keys(fresh).length === 0) return pickAdParams(saved[clickKey]);
  try {
    store.setItem(storageKey, JSON.stringify({ ...saved, [clickKey]: fresh }));
  } catch {
    /* private mode or quota */
  }
  return fresh;
}
