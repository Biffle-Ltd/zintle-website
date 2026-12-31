import { type ClientAppId, currentAppId } from "./appIdFromUrl.ts";

const UNRESOLVED_ACLID = "{ACLID}";
const PLAY_STORE_URLS: Record<ClientAppId, string> = {
  biffle: "https://play.google.com/store/apps/details?id=ai.biffle",
  cheebo: "https://play.google.com/store/apps/details?id=ai.cheebo",
  zintle: "https://play.google.com/store/apps/details?id=ai.zintle",
};

/** Play Store listing of the app that opened the page. */
export function playStoreUrlForOrganisation(organisationId: string): string {
  return PLAY_STORE_URLS[currentAppId(organisationId)];
}

function playStoreClickId(aclid: string | null | undefined): string {
  if (typeof aclid !== "string") return "";
  const clickId = aclid.trim();
  if (!clickId || clickId === UNRESOLVED_ACLID) return "";
  return clickId;
}

/** The same listing. `referrer` is the TrafficJunky click id. */
export function campaignPlayStoreUrl(
  organisationId: string,
  aclid: string | null | undefined,
): string {
  const base = playStoreUrlForOrganisation(organisationId);
  const clickId = playStoreClickId(aclid);
  if (!clickId) return base;
  const url = new URL(base);
  url.searchParams.set("referrer", clickId);
  return url.toString();
}
