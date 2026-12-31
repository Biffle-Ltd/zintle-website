import { currentAppId } from "./appIdFromUrl.ts";
import { playStoreUrlForOrganisation } from "./campaignPlayStore.ts";

/** Biffle campaign: external fb redirect landing. */
const BIFFLE_FB_REDIRECT_URL = "https://biffle.ai/fbredirect";

/**
 * After successful campaign payment — Zintle uses in-app `/fb-redirect`;
 * Biffle uses external fbredirect URL; Cheebo opens its Play Store listing,
 * because cheebo.in/fbredirect can open Biffle's.
 * fbclid is not passed: campaign login already stored + associated attribution.
 */
export function triggerCampaignFbRedirect({
  organisationId,
  navigate,
}: {
  organisationId: string;
  navigate: (to: string) => void;
}): void {
  const appId = currentAppId(organisationId);
  if (appId === "cheebo") {
    window.location.assign(playStoreUrlForOrganisation(organisationId));
    return;
  }
  if (appId === "biffle") {
    window.location.assign(BIFFLE_FB_REDIRECT_URL);
    return;
  }
  navigate("/fb-redirect");
}
