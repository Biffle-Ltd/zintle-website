import { enqueueGoogleAnalyticsEvent } from "./googleAnalytics.ts";
import { isBiffleOrganisationId } from "./organisationIdFromUrl.ts";

/** Zintle Meta Pixel / dataset */
export const ZINTLE_META_PIXEL_ID = "1223829379897212";

/** Biffle Meta Pixel / dataset */
export const BIFFLE_META_PIXEL_ID = "661930529945825";

declare global {
  interface Window {
    fbq?: (...args: unknown[]) => void;
  }
}

export function getMetaPixelIdForOrganisation(organisationId: string): string {
  return isBiffleOrganisationId(organisationId)
    ? BIFFLE_META_PIXEL_ID
    : ZINTLE_META_PIXEL_ID;
}

/** Route PageView to the org-specific pixel only (both pixels are inited in index.html). */
export function sendMetaPixelPageView(organisationId: string): void {
  enqueueGoogleAnalyticsEvent({
    organisationId,
    eventName: "PageView",
  });

  const fbq = typeof window !== "undefined" ? window.fbq : undefined;
  if (typeof fbq !== "function") return;

  const pixelId = getMetaPixelIdForOrganisation(organisationId);
  try {
    fbq("trackSingle", pixelId, "PageView");
  } catch {
    console.error("Failed to send Meta PageView", pixelId);
  }
}

/** Our own analytics API takes these. They must not go to Meta unhashed. */
const CONTACT_AND_AUTH_KEYS = new Set([
  "phone_number",
  "phone",
  "email",
  "token",
  "access_token",
  "id_token",
  "password",
]);

export function withoutContactDetails(
  payload: Record<string, unknown>,
): Record<string, unknown> {
  const clean: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(payload)) {
    if (CONTACT_AND_AUTH_KEYS.has(key.toLowerCase())) continue;
    clean[key] =
      value !== null && typeof value === "object" && !Array.isArray(value)
        ? withoutContactDetails(value as Record<string, unknown>)
        : value;
  }
  return clean;
}

/** Route a custom event to the org-specific pixel only (not all inited pixels). */
export function sendMetaPixelCustomEvent(
  organisationId: string,
  eventName: string,
  payload: Record<string, unknown>,
): void {
  enqueueGoogleAnalyticsEvent({
    organisationId,
    eventName,
    params: payload,
  });

  const fbq = typeof window !== "undefined" ? window.fbq : undefined;
  if (typeof fbq !== "function") return;

  const pixelId = getMetaPixelIdForOrganisation(organisationId);
  const metaPayload = withoutContactDetails(payload);
  try {
    fbq("trackSingleCustom", pixelId, eventName, metaPayload);
    console.log("Meta pixel event sent", pixelId, eventName, metaPayload);
  } catch {
    console.error(
      "Failed to send Meta pixel event",
      pixelId,
      eventName,
      metaPayload,
    );
  }
}
