import { appHeaders } from "./appIdFromUrl.ts";
import { HOST } from "./host.ts";
import { headerSafeToken } from "./headerSafeToken.ts";
import {
  USER_DETAILS_CACHE_TTL_MS,
  apiCacheStorageKey,
  clearApiCache,
  readApiCache,
  takeBootPrefetchJson,
  writeApiCache,
} from "./webviewApiCache.ts";

export type LanguageOption = {
  id: number;
  code: string;
  name: string;
  is_active: boolean;
};

export type UserIdentityGender = "Male" | "Female" | "Other";

export type UserDetailsData = {
  is_member?: boolean;
  languages?: LanguageOption[];
  gender?: string | null;
  [key: string]: unknown;
};

function normalizeLanguageOption(raw: unknown): LanguageOption | null {
  if (!raw || typeof raw !== "object") return null;
  const row = raw as Record<string, unknown>;
  const id = typeof row.id === "number" ? row.id : Number(row.id);
  const code = row.code != null ? String(row.code).trim() : "";
  const name = row.name != null ? String(row.name).trim() : "";
  if (!Number.isFinite(id) || !code || !name) return null;
  return {
    id,
    code,
    name,
    is_active: row.is_active !== false,
  };
}

function parseLanguageList(payload: unknown): LanguageOption[] {
  if (!payload || typeof payload !== "object") return [];
  const root = payload as Record<string, unknown>;
  const data = root.data ?? root;
  if (Array.isArray(data)) {
    return data
      .map(normalizeLanguageOption)
      .filter((l): l is LanguageOption => l != null);
  }
  if (data && typeof data === "object") {
    const inner = data as Record<string, unknown>;
    const list = inner.languages ?? inner.results;
    if (Array.isArray(list)) {
      return list
        .map(normalizeLanguageOption)
        .filter((l): l is LanguageOption => l != null);
    }
  }
  return [];
}

export function parseIdentityGender(
  value: unknown,
): UserIdentityGender | null {
  const gender = String(value ?? "").trim();
  return gender === "Male" || gender === "Female" || gender === "Other"
    ? gender
    : null;
}

export function userNeedsIdentityGender(
  details: Pick<UserDetailsData, "gender">,
): boolean {
  return parseIdentityGender(details.gender) == null;
}

export function firstActiveLanguageCode(
  details: Pick<UserDetailsData, "languages">,
): string | null {
  const langs = details.languages;
  if (!Array.isArray(langs)) return null;
  for (const lang of langs) {
    if (lang.is_active === false) continue;
    const code = String(lang.code ?? "").trim();
    if (code) return code;
  }
  return null;
}

export function userNeedsLanguageSelection(
  details: Pick<UserDetailsData, "languages">,
): boolean {
  return firstActiveLanguageCode(details) == null;
}

let webCallProfileRequest: {
  token: string;
  organisationId: string;
  promise: Promise<UserDetailsData>;
} | null = null;

/** Drop a profile fetched before gender and language were saved together. */
export function resetWebCallProfileRequest(): void {
  webCallProfileRequest = null;
}

/** One get-user-details for the call. A remount reuses the same request. */
export function fetchWebCallProfileOnce(
  token: string,
  organisationId: string,
): Promise<UserDetailsData> {
  if (
    webCallProfileRequest?.token === token &&
    webCallProfileRequest.organisationId === organisationId
  ) {
    return webCallProfileRequest.promise;
  }
  let promise: Promise<UserDetailsData>;
  promise = fetchUserDetails(token, organisationId).catch((err) => {
    if (webCallProfileRequest?.promise === promise) webCallProfileRequest = null;
    throw err;
  });
  webCallProfileRequest = { token, organisationId, promise };
  return promise;
}

type UserDetailsApiResponse = {
  data?: UserDetailsData;
};

type CachedMembership = {
  is_member: boolean;
};

function userDetailsCacheKey(
  organisationId: string,
  token: string | null,
): string {
  return apiCacheStorageKey("userDetails", organisationId, token);
}

export function readCachedUserDetails(
  token: string,
  organisationId: string,
): CachedMembership | null {
  const jwtToken = headerSafeToken(token);
  if (!jwtToken) return null;
  const cached = readApiCache<CachedMembership>(
    userDetailsCacheKey(organisationId, jwtToken),
    USER_DETAILS_CACHE_TTL_MS,
  );
  if (!cached || typeof cached.is_member !== "boolean") return null;
  return cached;
}

export function clearCachedUserDetails(
  token: string | null | undefined,
  organisationId: string,
): void {
  const jwtToken = headerSafeToken(token);
  if (!jwtToken) return;
  clearApiCache(userDetailsCacheKey(organisationId, jwtToken));
}

function rememberUserDetails(
  organisationId: string,
  token: string | null,
  data: UserDetailsData,
): UserDetailsData {
  if (token && typeof data.is_member === "boolean") {
    writeApiCache(userDetailsCacheKey(organisationId, token), {
      is_member: data.is_member,
    });
  }
  return data;
}

function userDetailsHttpError(status: number): Error & { status?: number } {
  const err = new Error(`HTTP ${status}`) as Error & { status?: number };
  err.status = status;
  return err;
}

/**
 * Reuses the HTML-boot prefetch (`window.__ZNW_USER_DETAILS`) when present.
 * Keep the prefetch URL in `znw-boot.js` in sync with `HOST` in `utils/host.ts`.
 */
export async function fetchUserDetails(
  token: string,
  organisationId: string,
  signal?: AbortSignal,
): Promise<UserDetailsData> {
  const jwtToken = headerSafeToken(token);
  if (signal?.aborted) throw new DOMException("Aborted", "AbortError");

  const boot = await takeBootPrefetchJson<UserDetailsApiResponse>(
    typeof window !== "undefined" ? window.__ZNW_USER_DETAILS : undefined,
    organisationId,
    Boolean(jwtToken),
  );
  if (boot?.ok) {
    return rememberUserDetails(
      organisationId,
      jwtToken,
      boot.json?.data ?? {},
    );
  }

  const response = await fetch(
    `${HOST}/api/v1/user_center/details/get-user-details/`,
    {
      method: "GET",
      headers: {
        "Content-Type": "application/json",
        ...(jwtToken ? { Authorization: `Bearer ${jwtToken}` } : {}),
        ...appHeaders(organisationId),
      },
      signal,
    },
  );
  if (!response.ok) {
    throw userDetailsHttpError(response.status);
  }
  const json = (await response.json()) as UserDetailsApiResponse;
  return rememberUserDetails(organisationId, jwtToken, json?.data ?? {});
}

export async function fetchAvailableLanguages(
  organisationId: string,
  token?: string | null,
  signal?: AbortSignal,
): Promise<LanguageOption[]> {
  const jwtToken = headerSafeToken(token);
  const response = await fetch(
    `${HOST}/api/v1/creator_center/application/get-languages/`,
    {
      method: "GET",
      headers: {
        "Content-Type": "application/json",
        ...(jwtToken ? { Authorization: `Bearer ${jwtToken}` } : {}),
        ...appHeaders(organisationId),
      },
      signal,
    },
  );
  if (!response.ok) {
    const err = new Error(`HTTP ${response.status}`) as Error & {
      status?: number;
    };
    err.status = response.status;
    throw err;
  }
  const json = await response.json();
  return parseLanguageList(json).filter((l) => l.is_active);
}

export async function updateUserLanguages(
  token: string,
  organisationId: string,
  languageCode: string,
  signal?: AbortSignal,
): Promise<void> {
  const jwtToken = headerSafeToken(token);
  const code = languageCode.trim();
  if (!code) throw new Error("Language code is required");

  const response = await fetch(
    `${HOST}/api/v1/user_center/details/update-user-profile-details/`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(jwtToken ? { Authorization: `Bearer ${jwtToken}` } : {}),
        ...appHeaders(organisationId),
      },
      body: JSON.stringify({ languages: [code] }),
      signal,
    },
  );
  if (!response.ok) {
    const err = new Error(`HTTP ${response.status}`) as Error & {
      status?: number;
    };
    err.status = response.status;
    throw err;
  }
}

/** One profile write after both web-call preferences are chosen. */
export async function updateWebCallPreferences(
  token: string,
  organisationId: string,
  prefs: { identityGender: UserIdentityGender; languageCode: string },
  signal?: AbortSignal,
): Promise<void> {
  const jwtToken = headerSafeToken(token);
  const code = prefs.languageCode.trim();
  if (!code) throw new Error("Language code is required");
  const response = await fetch(
    `${HOST}/api/v1/user_center/details/update-user-profile-details/`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(jwtToken ? { Authorization: `Bearer ${jwtToken}` } : {}),
        ...appHeaders(organisationId),
      },
      body: JSON.stringify({
        gender: prefs.identityGender,
        languages: [code],
      }),
      signal,
    },
  );
  if (!response.ok) {
    const err = new Error(`HTTP ${response.status}`) as Error & {
      status?: number;
    };
    err.status = response.status;
    throw err;
  }
}

export function languageScriptGlyph(code: string): string {
  const map: Record<string, string> = {
    hi: "हि",
    ta: "த",
    te: "తె",
    bn: "বা",
    ml: "മ",
    kn: "ಕ",
  };
  return map[code.trim().toLowerCase()] ?? code.slice(0, 2).toUpperCase();
}
