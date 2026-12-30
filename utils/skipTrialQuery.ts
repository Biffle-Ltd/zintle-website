import {
  DEFAULT_ORGANISATION_ID,
  isBiffleOrganisationId,
} from "./organisationIdFromUrl.ts";

const SKIP_TRIAL_SESSION_KEY = "znw_zintle_skip_trial";

/**
 * `skip_trial` query: 1 / true hides the Zintle coin-store free trial.
 * 0, false, absent, or junk keeps the current flow.
 */
export function parseSkipTrialQueryParam(
  raw: string | null | undefined,
): boolean {
  if (raw == null || !String(raw).trim()) return false;
  const v = String(raw).trim().toLowerCase();
  return v === "true" || v === "1";
}

/** Highest-priority Zintle coin-store gate. Biffle ignores the flag. */
export function zintleCoinStoreSkipTrial(
  organisationId: string,
  search: string,
): boolean {
  if (isBiffleOrganisationId(organisationId)) return false;
  const params = new URLSearchParams(
    search.startsWith("?") ? search.slice(1) : search,
  );
  return parseSkipTrialQueryParam(params.get("skip_trial"));
}

/**
 * The payment gateway returns to `/payment-status` without `skip_trial`.
 * Each Zintle store visit records its own value, so a later visit without the
 * flag clears an earlier one.
 */
export function rememberZintleSkipTrial(
  organisationId: string,
  skipTrial: boolean,
): void {
  if (isBiffleOrganisationId(organisationId)) return;
  try {
    if (skipTrial) sessionStorage.setItem(SKIP_TRIAL_SESSION_KEY, "1");
    else sessionStorage.removeItem(SKIP_TRIAL_SESSION_KEY);
  } catch {
    /* storage blocked: the store URL still carries the flag */
  }
}

/** Coin store path after a payment return, with this session's `skip_trial`. */
export function coinStorePathAfterPayment(organisationId: string): string {
  const q = new URLSearchParams();
  if (organisationId && organisationId !== DEFAULT_ORGANISATION_ID) {
    q.set("organisation_id", organisationId);
  }
  if (!isBiffleOrganisationId(organisationId)) {
    try {
      if (sessionStorage.getItem(SKIP_TRIAL_SESSION_KEY) === "1") {
        q.set("skip_trial", "1");
      }
    } catch {
      /* storage blocked */
    }
  }
  const query = q.toString();
  return query ? `/coins?${query}` : "/coins";
}
