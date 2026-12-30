import { currentAppId } from "./appIdFromUrl.ts";

/** Biffle campaign: external fb redirect landing. */
const BIFFLE_FB_REDIRECT_URL = "https://biffle.ai/fbredirect";
/** cheebo.in/fbredirect can open Biffle's listing, so go to the store directly. */
const CHEEBO_PLAY_STORE_URL =
  "https://play.google.com/store/apps/details?id=ai.cheebo";

/**
 * After successful campaign payment — Zintle uses in-app `/fb-redirect`;
 * Biffle uses external fbredirect URL; Cheebo opens its Play Store listing.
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
    window.location.assign(CHEEBO_PLAY_STORE_URL);
    return;
  }
  if (appId === "biffle") {
    window.location.assign(BIFFLE_FB_REDIRECT_URL);
    return;
  }
  navigate("/fb-redirect");
}
