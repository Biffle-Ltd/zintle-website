import { isBiffleOrganisationId } from "./organisationIdFromUrl.ts";

/** Store listings, named as in the backend's app registry. */
export type ClientAppId = "biffle" | "cheebo" | "zintle";

/** Keep the key and the rules below in sync with znw-boot.js. */
const APP_ID_SESSION_KEY = "znw_app_id";

/** Used only when storage is blocked. Lasts until the page reloads. */
let lastAppId: ClientAppId | null = null;

/** Biffle and Cheebo are two apps of the Biffle organisation. */
function appForOrganisation(
  raw: string | null | undefined,
  organisationId: string,
): ClientAppId | null {
  const appId = raw?.trim().toLowerCase();
  if (isBiffleOrganisationId(organisationId)) {
    return appId === "biffle" || appId === "cheebo" ? appId : null;
  }
  return appId === "zintle" ? appId : null;
}

/** The organisation's first app. The backend assumes it when a request names no app. */
function originalAppId(organisationId: string): ClientAppId {
  return isBiffleOrganisationId(organisationId) ? "biffle" : "zintle";
}

/**
 * App that opened the page, from the `app_id` query.
 * Later pages and the payment return can drop the query, so the last valid
 * value is kept for this tab. Without one, the organisation's original app.
 * znw-boot.js drops the kept value when a new visit names no app.
 */
export function resolveAppId(
  organisationId: string,
  search: string,
): ClientAppId {
  const fromUrl = appForOrganisation(
    new URLSearchParams(search).get("app_id"),
    organisationId,
  );
  try {
    if (fromUrl) {
      sessionStorage.setItem(APP_ID_SESSION_KEY, fromUrl);
    } else {
      const stored = appForOrganisation(
        sessionStorage.getItem(APP_ID_SESSION_KEY),
        organisationId,
      );
      if (stored) return stored;
    }
  } catch {
    if (fromUrl) lastAppId = fromUrl;
    const last = appForOrganisation(lastAppId, organisationId);
    if (last) return last;
  }
  return fromUrl ?? originalAppId(organisationId);
}

/** App of the page that is open now. */
export function currentAppId(organisationId: string): ClientAppId {
  const search =
    typeof window === "undefined" ? "" : (window.location?.search ?? "");
  return resolveAppId(organisationId, search);
}

/** The app when it is not its organisation's original one (Cheebo), else null. */
export function secondaryAppId(organisationId: string): ClientAppId | null {
  const appId = currentAppId(organisationId);
  return appId === originalAppId(organisationId) ? null : appId;
}

/** True on pages opened by the Cheebo app. */
export function isCheeboApp(organisationId: string): boolean {
  return secondaryAppId(organisationId) === "cheebo";
}

/**
 * Headers that tell the backend whose catalog, orders and events a request is
 * for. Use them on every backend call. Biffle and Zintle requests stay exactly
 * as they were: only a second app sends `X-App-ID`.
 */
export function appHeaders(organisationId: string): Record<string, string> {
  const appId = secondaryAppId(organisationId);
  return {
    "X-Organisation-ID": organisationId,
    ...(appId ? { "X-App-ID": appId } : {}),
  };
}
