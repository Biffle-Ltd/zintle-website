import { isBiffleOrganisationId } from "./organisationIdFromUrl.ts";

/** Store listings, named as in the backend's app registry. */
export type ClientAppId = "biffle" | "cheebo" | "zintle";

const APP_ID_SESSION_KEY = "znw_app_id";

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

/**
 * App that opened the page, from the `app_id` query.
 * Later pages and the payment return can drop the query, so the last valid
 * value is kept for this tab. Without one, the organisation's original app.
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
    /* storage blocked: only the URL names the app */
  }
  return (
    fromUrl ?? (isBiffleOrganisationId(organisationId) ? "biffle" : "zintle")
  );
}

/** App of the page that is open now. */
export function currentAppId(organisationId: string): ClientAppId {
  const search =
    typeof window === "undefined" ? "" : (window.location?.search ?? "");
  return resolveAppId(organisationId, search);
}
