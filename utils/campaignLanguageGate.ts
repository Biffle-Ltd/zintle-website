import type { NavigateFunction } from "react-router-dom";
import { readCampaignAclidFromParams } from "./tjAclid";
import { copyShareChatVerifyParams } from "./shareChatPixel";
import { refreshCampaignCheckoutPlanPath } from "./campaignFreePlan";
import {
  CAMPAIGN_HINDI_LANGUAGE_CODE,
  CAMPAIGN_TAMIL_LANGUAGE_CODE,
  isCampaignLanguagePickerFlow,
  isCampaignTamilLanguageFlag,
} from "./campaignTamilFlag";
import { isBiffleOrganisationId } from "./organisationIdFromUrl";
import {
  buildCampaignLanguagePath,
  CAMPAIGN_LANGUAGE_REDIRECT_KEY,
} from "./postLoginRedirect";
import {
  fetchUserDetails,
  userNeedsLanguageSelection,
} from "./userProfileApi";

export type CampaignLanguageGateResult = "checkout" | "language";

/** Skip duplicate get-user-details when checkout gate already ran upstream. */
const CAMPAIGN_LANGUAGE_GATE_PASSED_KEY =
  "zintle_campaign_language_gate_passed";

/** Language selection is mandatory only for Biffle campaign checkout. */
export function isBiffleCampaignLanguageFlow(organisationId: string): boolean {
  return isBiffleOrganisationId(organisationId);
}

function searchFromRelativePath(path: string): string {
  const idx = path.indexOf("?");
  return idx >= 0 ? path.slice(idx) : "";
}

/** Org and click ids — used when checkout must not open on a stale anonymous SKU. */
function campaignLandingFromCheckoutPath(checkoutPath: string): string {
  const query = searchFromRelativePath(checkoutPath);
  const params = new URLSearchParams(
    query.startsWith("?") ? query.slice(1) : query,
  );
  const preserved = new URLSearchParams();
  for (const key of ["organisation_id", "fbclid", "aclid", "tamil", "all"] as const) {
    const value =
      key === "aclid"
        ? readCampaignAclidFromParams(params)
        : (params.get(key)?.trim() ?? "");
    if (value) preserved.set(key, value);
  }
  copyShareChatVerifyParams(params, preserved);
  const q = preserved.toString();
  return q ? `/campaign?${q}` : "/campaign";
}

/** Call before navigating to campaign checkout after language is confirmed. */
export function markCampaignLanguageGatePassed(organisationId: string): void {
  sessionStorage.setItem(CAMPAIGN_LANGUAGE_GATE_PASSED_KEY, organisationId);
}

/** Returns true once per navigation if upstream already verified language. */
export function consumeCampaignLanguageGatePassed(
  organisationId: string,
): boolean {
  const passed = sessionStorage.getItem(CAMPAIGN_LANGUAGE_GATE_PASSED_KEY);
  if (passed !== organisationId) return false;
  sessionStorage.removeItem(CAMPAIGN_LANGUAGE_GATE_PASSED_KEY);
  return true;
}

export async function resolveCampaignLanguageGate(opts: {
  token: string;
  organisationId: string;
  checkoutPath: string;
}): Promise<CampaignLanguageGateResult> {
  if (!isBiffleCampaignLanguageFlow(opts.organisationId)) {
    return "checkout";
  }

  const details = await fetchUserDetails(opts.token, opts.organisationId);
  if (userNeedsLanguageSelection(details)) {
    sessionStorage.setItem(CAMPAIGN_LANGUAGE_REDIRECT_KEY, opts.checkoutPath);
    return "language";
  }
  return "checkout";
}

/**
 * Post-login campaign navigation: Biffle only — language screen when needed, otherwise checkout.
 * Zintle still re-fetches the trial plan with the JWT so remainders 7/8/9
 * leave the logged-out ₹49 SKU before checkout.
 */
export async function navigateAfterCampaignLoginGate(opts: {
  checkoutPath: string;
  token: string;
  organisationId: string;
  navigate: NavigateFunction;
  languageSearchQuery?: string;
}): Promise<void> {
  if (!isBiffleCampaignLanguageFlow(opts.organisationId)) {
    try {
      const checkoutPath = await refreshCampaignCheckoutPlanPath({
        checkoutPath: opts.checkoutPath,
        organisationId: opts.organisationId,
        token: opts.token,
      });
      opts.navigate(checkoutPath);
    } catch (refreshErr) {
      console.error("[Campaign] Failed to refresh plan details", refreshErr);
      opts.navigate(campaignLandingFromCheckoutPath(opts.checkoutPath));
    }
    return;
  }

  const languageSearch =
    opts.languageSearchQuery ?? searchFromRelativePath(opts.checkoutPath);
  if (
    !isCampaignLanguagePickerFlow(languageSearch) &&
    !isCampaignLanguagePickerFlow(opts.checkoutPath)
  ) {
    const directLanguage =
      isCampaignTamilLanguageFlag(languageSearch) ||
      isCampaignTamilLanguageFlag(opts.checkoutPath)
        ? CAMPAIGN_TAMIL_LANGUAGE_CODE
        : CAMPAIGN_HINDI_LANGUAGE_CODE;
    try {
      const checkoutPath = await refreshCampaignCheckoutPlanPath({
        checkoutPath: opts.checkoutPath,
        organisationId: opts.organisationId,
        token: opts.token,
        language: directLanguage,
      });
      markCampaignLanguageGatePassed(opts.organisationId);
      opts.navigate(checkoutPath);
    } catch (refreshErr) {
      console.error("[Campaign] Failed to refresh plan details", refreshErr);
      opts.navigate(opts.checkoutPath);
    }
    return;
  }

  const goToLanguageScreen = () => {
    sessionStorage.setItem(CAMPAIGN_LANGUAGE_REDIRECT_KEY, opts.checkoutPath);
    opts.navigate(buildCampaignLanguagePath(languageSearch));
  };

  try {
    const gate = await resolveCampaignLanguageGate({
      token: opts.token,
      organisationId: opts.organisationId,
      checkoutPath: opts.checkoutPath,
    });
    if (gate === "language") {
      opts.navigate(buildCampaignLanguagePath(languageSearch));
      return;
    }
    let checkoutPath: string;
    try {
      checkoutPath = await refreshCampaignCheckoutPlanPath({
        checkoutPath: opts.checkoutPath,
        organisationId: opts.organisationId,
        token: opts.token,
      });
    } catch (refreshErr) {
      console.error("[Campaign] Failed to refresh plan details", refreshErr);
      opts.navigate(campaignLandingFromCheckoutPath(opts.checkoutPath));
      return;
    }
    markCampaignLanguageGatePassed(opts.organisationId);
    opts.navigate(checkoutPath);
  } catch (err) {
    console.error("[Campaign] Language gate failed", err);
    goToLanguageScreen();
  }
}

/** Blocks Biffle campaign checkout until the user has a saved language. */
export async function resolveCampaignSubscriptionsLanguageGate(opts: {
  token: string;
  organisationId: string;
  checkoutPath: string;
  languageSearchQuery: string;
  navigate: NavigateFunction;
}): Promise<"allowed" | "redirecting"> {
  if (!isBiffleCampaignLanguageFlow(opts.organisationId)) {
    return "allowed";
  }

  if (consumeCampaignLanguageGatePassed(opts.organisationId)) {
    return "allowed";
  }

  if (
    !isCampaignLanguagePickerFlow(opts.languageSearchQuery) &&
    !isCampaignLanguagePickerFlow(opts.checkoutPath)
  ) {
    return "allowed";
  }

  try {
    const gate = await resolveCampaignLanguageGate({
      token: opts.token,
      organisationId: opts.organisationId,
      checkoutPath: opts.checkoutPath,
    });
    if (gate === "language") {
      opts.navigate(buildCampaignLanguagePath(opts.languageSearchQuery), {
        replace: true,
      });
      return "redirecting";
    }
    markCampaignLanguageGatePassed(opts.organisationId);
    return "allowed";
  } catch (err) {
    console.error("[Subscriptions] Campaign language gate failed", err);
    sessionStorage.setItem(CAMPAIGN_LANGUAGE_REDIRECT_KEY, opts.checkoutPath);
    opts.navigate(buildCampaignLanguagePath(opts.languageSearchQuery), {
      replace: true,
    });
    return "redirecting";
  }
}

export function getCampaignLanguageCheckoutRedirect(): string | null {
  return sessionStorage.getItem(CAMPAIGN_LANGUAGE_REDIRECT_KEY);
}

export function clearCampaignLanguageCheckoutRedirect(): void {
  sessionStorage.removeItem(CAMPAIGN_LANGUAGE_REDIRECT_KEY);
}
