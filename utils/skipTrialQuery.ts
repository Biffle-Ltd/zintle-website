import { isBiffleOrganisationId } from "./organisationIdFromUrl.ts";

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
