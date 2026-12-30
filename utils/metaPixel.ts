import { type ClientAppId, currentAppId } from "./appIdFromUrl.ts";
import { enqueueGoogleAnalyticsEvent } from "./googleAnalytics.ts";

/** Zintle Meta Pixel / dataset */
export const ZINTLE_META_PIXEL_ID = "1223829379897212";

/** Biffle Meta Pixel / dataset */
export const BIFFLE_META_PIXEL_ID = "661930529945825";

/** Cheebo Meta Pixel / dataset. Keep equal to META_PIXEL_ID_CHEEBO on the backend. */
export const CHEEBO_META_PIXEL_ID = "2366030100910889";

const META_PIXEL_IDS: Record<ClientAppId, string> = {
  biffle: BIFFLE_META_PIXEL_ID,
  cheebo: CHEEBO_META_PIXEL_ID,
  zintle: ZINTLE_META_PIXEL_ID,
};

declare global {
  interface Window {
    fbq?: (...args: unknown[]) => void;
  }
}

let cheeboPixelInited = false;

/**
 * Pixel of the app that opened the page. index.html inits Biffle's and Zintle's,
 * except on Cheebo pages. Cheebo's is inited here, on Cheebo pages only. That
 * way Meta's automatic click events never reach another app's pixel.
 */
function pixelIdForPage(
  fbq: (...args: unknown[]) => void,
  organisationId: string,
): string {
  const appId = currentAppId(organisationId);
  if (appId === "cheebo" && !cheeboPixelInited) {
    fbq("init", CHEEBO_META_PIXEL_ID);
    cheeboPixelInited = true;
  }
  return META_PIXEL_IDS[appId];
}

/** Route PageView to the app's pixel only. */
export function sendMetaPixelPageView(organisationId: string): void {
  const params = { app_id: currentAppId(organisationId) };
  enqueueGoogleAnalyticsEvent({
    organisationId,
    eventName: "PageView",
    params,
  });

  const fbq = typeof window !== "undefined" ? window.fbq : undefined;
  if (typeof fbq !== "function") return;

  try {
    fbq("trackSingle", pixelIdForPage(fbq, organisationId), "PageView", params);
  } catch {
    console.error("Failed to send Meta PageView", organisationId);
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

/** Route a custom event to the app's pixel only (not all inited pixels). */
export function sendMetaPixelCustomEvent(
  organisationId: string,
  eventName: string,
  eventParams: Record<string, unknown>,
): void {
  const payload = { app_id: currentAppId(organisationId), ...eventParams };
  enqueueGoogleAnalyticsEvent({
    organisationId,
    eventName,
    params: payload,
  });

  const fbq = typeof window !== "undefined" ? window.fbq : undefined;
  if (typeof fbq !== "function") return;

  const metaPayload = withoutContactDetails(payload);
  try {
    const pixelId = pixelIdForPage(fbq, organisationId);
    fbq("trackSingleCustom", pixelId, eventName, metaPayload);
    console.log("Meta pixel event sent", pixelId, eventName, metaPayload);
  } catch {
    console.error(
      "Failed to send Meta pixel event",
      organisationId,
      eventName,
      metaPayload,
    );
  }
}
