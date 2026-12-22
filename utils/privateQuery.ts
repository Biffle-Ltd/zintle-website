import { getOrganisationIdFromSearch } from "./organisationIdFromUrl.ts";

/**
 * The apps open pages with the login token and user details in the query.
 * znw-boot.js takes these keys out of the address bar before Meta, ShareChat or
 * Google load, because those scripts read `location.href` themselves.
 * Site code reads the values from here. Do not put them back into a URL.
 *
 * Keep the keys, storage key and record shape in sync with znw-boot.js.
 */
export const PRIVATE_QUERY_KEYS = [
  "id",
  "user",
  "device_info",
  "app_info",
] as const;

export const PRIVATE_QUERY_STORAGE_KEY = "znw_private_query";

export type PrivateQueryRecord = {
  organisationId: string;
  values: Record<string, string>;
};

type PrivateQueryWindow = {
  __ZNW_PRIVATE_QUERY?: PrivateQueryRecord | null;
};

function privateWindow(): PrivateQueryWindow | null {
  return typeof window === "undefined"
    ? null
    : (window as unknown as PrivateQueryWindow);
}

function readRecord(organisationId: string): PrivateQueryRecord | null {
  const record = privateWindow()?.__ZNW_PRIVATE_QUERY;
  return record && record.organisationId === organisationId ? record : null;
}

function writeRecord(record: PrivateQueryRecord): void {
  const target = privateWindow();
  if (!target) return;
  target.__ZNW_PRIVATE_QUERY = record;
  try {
    sessionStorage.setItem(PRIVATE_QUERY_STORAGE_KEY, JSON.stringify(record));
  } catch {
    /* private mode: the value lasts until the page reloads */
  }
}

/**
 * Query params plus the private values for the same organisation.
 * A token in `search` wins, and then another user's details are not mixed in.
 */
export function readQueryWithPrivate(
  search: string,
  pathname?: string,
  organisationId: string = getOrganisationIdFromSearch(search, pathname),
): URLSearchParams {
  const params = new URLSearchParams(
    search.startsWith("?") ? search.slice(1) : search,
  );
  const record = readRecord(organisationId);
  if (!record) return params;
  const ownToken = params.get("id");
  if (ownToken && record.values.id && ownToken !== record.values.id) {
    return params;
  }
  for (const key of PRIVATE_QUERY_KEYS) {
    const value = record.values[key];
    if (value && !params.get(key)) params.set(key, value);
  }
  return params;
}

/** Keep a token for the next in-app page without writing it into the URL. */
export function setPrivateToken(organisationId: string, token: string): void {
  const current = readRecord(organisationId);
  writeRecord({
    organisationId,
    values: { ...current?.values, id: token },
  });
}

/** Call on login, logout or an expired session, so stored login state wins again. */
export function clearPrivateToken(organisationId: string): void {
  const current = readRecord(organisationId);
  if (!current?.values.id) return;
  const { id: _dropped, ...values } = current.values;
  writeRecord({ organisationId, values });
}
