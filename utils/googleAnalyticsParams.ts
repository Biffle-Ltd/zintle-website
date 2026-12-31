import type { ClientAppId } from "./appIdFromUrl.ts";

/** GA4 event params are flat scalars. Meta payloads are not. */

const MAX_PARAMS = 25;
const MAX_VALUE_LENGTH = 100;
/** page_location / page_referrer allow 1,000 characters, not the 100-character custom-param cap. */
const MAX_PAGE_URL_LENGTH = 1000;

/**
 * Google Ads reads these from the landing URL to choose the channel.
 * Cross-network (Performance Max, Demand Gen, App) needs the click id.
 * Everything else in the query, including the login token in `id`, is dropped.
 */
const ATTRIBUTION_QUERY_KEYS = new Set([
  "gclid",
  "gbraid",
  "wbraid",
  "gclsrc",
  "dclid",
  "gad_source",
  "gad_campaignid",
  "utm_id",
  "utm_source",
  "utm_medium",
  "utm_campaign",
  "utm_source_platform",
  "utm_term",
  "utm_content",
  "utm_creative_format",
  "utm_marketing_tactic",
]);

const DROPPED_KEYS = new Set([
  "phone_number",
  "email",
  "token",
  "access_token",
  "id_token",
  "password",
]);

function coerce(value: unknown): string | number | undefined {
  if (typeof value === "number") {
    return Number.isFinite(value) ? value : undefined;
  }
  if (typeof value === "boolean") return value ? "true" : "false";
  if (typeof value === "string") {
    const text = value.trim();
    if (!text) return undefined;
    return text.slice(0, MAX_VALUE_LENGTH);
  }
  return undefined;
}

function paramKey(key: string): string {
  return key === "session_id" ? "event_session_id" : key;
}

export function readAnalyticsUserId(
  payload: Record<string, unknown> | undefined,
): string | undefined {
  const raw = payload?.user_id;
  if (typeof raw === "number" && Number.isFinite(raw)) return String(raw);
  if (typeof raw === "string" && raw.trim()) {
    return raw.trim().slice(0, 256);
  }
  return undefined;
}

/** Keep Meta's scalar fields. Drop contact details, tokens, and nested objects. */
export function toGoogleAnalyticsParams(
  payload: Record<string, unknown> | undefined,
): Record<string, string | number> {
  const params: Record<string, string | number> = {};

  const add = (key: string, value: unknown) => {
    if (Object.keys(params).length >= MAX_PARAMS) return;
    const name = paramKey(key);
    if (DROPPED_KEYS.has(name.toLowerCase())) return;
    if (params[name] !== undefined) return;
    const coerced = coerce(value);
    if (coerced === undefined) return;
    params[name] = coerced;
  };

  if (!payload) return params;

  for (const [key, value] of Object.entries(payload)) {
    if (DROPPED_KEYS.has(key.toLowerCase())) continue;
    if (
      key === "event_info" &&
      value !== null &&
      typeof value === "object" &&
      !Array.isArray(value)
    ) {
      for (const [innerKey, innerValue] of Object.entries(
        value as Record<string, unknown>,
      )) {
        add(innerKey, innerValue);
      }
      continue;
    }
    add(key, value);
  }

  return params;
}

/** Drop the login token and hash. Keep the ad click id and utm parameters. */
export function stripUrlForAnalytics(href: string): string | undefined {
  try {
    const url = new URL(href);
    const kept = new URLSearchParams();
    for (const [key, value] of url.searchParams) {
      if (!value || !ATTRIBUTION_QUERY_KEYS.has(key.toLowerCase())) continue;
      kept.append(key.toLowerCase(), value);
    }
    const pathOnly = `${url.origin}${url.pathname}`;
    const query = kept.toString();
    const withQuery = query ? `${pathOnly}?${query}` : pathOnly;
    if (withQuery.length <= MAX_PAGE_URL_LENGTH) return withQuery;
    // A cut query would send a partial click id. Fall back to the path.
    return pathOnly.length <= MAX_PAGE_URL_LENGTH
      ? pathOnly
      : pathOnly.slice(0, MAX_PAGE_URL_LENGTH);
  } catch {
    return undefined;
  }
}

/** Each app has its own stream. A blank id skips the hit, never another app's stream. */
export function measurementIdForApp(
  appId: ClientAppId,
  measurementIds: Record<ClientAppId, string>,
): string {
  return measurementIds[appId].trim();
}

/** The app logs this name in Firebase. A website or server copy double-counts it. */
const GOOGLE_ANALYTICS_SKIPPED_EVENTS = new Set(["CoinPaymentSuccess"]);

export function shouldSendEventToGoogleAnalytics(eventName: string): boolean {
  return !GOOGLE_ANALYTICS_SKIPPED_EVENTS.has(eventName.trim());
}

/**
 * Analytics stream for the app, and the Ads tag, kept as separate destinations.
 * Biffle and Zintle share `ads`. Cheebo's events must not reach it.
 */
export function eventDestinations(
  appId: ClientAppId,
  ids: Record<ClientAppId, string> & { ads: string; cheeboAds: string },
): { measurementId: string; adsId: string } {
  return {
    measurementId: measurementIdForApp(appId, ids),
    adsId: (appId === "cheebo" ? ids.cheeboAds : ids.ads).trim(),
  };
}
