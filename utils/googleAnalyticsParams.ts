import { isBiffleOrganisationId } from "./organisationIdFromUrl";

/** GA4 event params are flat scalars. Meta payloads are not. */

const MAX_PARAMS = 25;
const MAX_VALUE_LENGTH = 100;
/** page_location / page_referrer allow 1,000 characters, not the 100-character custom-param cap. */
const MAX_PAGE_URL_LENGTH = 1000;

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

/** Drop the query and hash. Coin and campaign URLs carry the login token there. */
export function stripUrlForAnalytics(href: string): string | undefined {
  try {
    const url = new URL(href);
    const stripped = `${url.origin}${url.pathname}`;
    return stripped.length <= MAX_PAGE_URL_LENGTH
      ? stripped
      : stripped.slice(0, MAX_PAGE_URL_LENGTH);
  } catch {
    return undefined;
  }
}

export function measurementIdForOrganisation(
  organisationId: string,
  measurementIds: { biffle: string; zintle: string },
): string {
  const chosen = isBiffleOrganisationId(organisationId)
    ? measurementIds.biffle
    : measurementIds.zintle;
  return chosen.trim();
}
