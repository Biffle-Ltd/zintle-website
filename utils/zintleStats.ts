export const ZINTLE_STATS_PATH = "/api/v1/zintle/stats/";

/** Local preview proxies this path. Production calls the API directly. */
export function zintleStatsUrl(apiHost: string): string {
  if (typeof window !== "undefined") {
    const host = window.location.hostname;
    if (host === "localhost" || host === "127.0.0.1") return "/zintle-stats";
  }
  return `${apiHost}${ZINTLE_STATS_PATH}`;
}

export type ZintlePublicStats = {
  asOf: string;
  timezone: string;
  conversations: number | null;
  people: number | null;
  peopleWhoCameBack: number | null;
  livePersonas: number | null;
};

export type ProofItem = {
  value: string;
  label: string;
};

function wholeCount(value: number): number | null {
  if (!Number.isFinite(value) || value < 0) return null;
  return Math.floor(value);
}

/** Floor the number so the hero never claims more than the ledger. */
export function formatPublicCount(value: number): string {
  const whole = wholeCount(value);
  if (whole == null) return "";
  if (whole < 1000) return whole.toLocaleString("en-IN");
  if (whole < 1000000) {
    const tenths = Math.floor(whole / 100) / 10;
    const label = Number.isInteger(tenths) ? String(tenths) : tenths.toFixed(1);
    return `${label}k+`;
  }
  if (whole < 10000000) {
    const lakhs = Math.floor(whole / 10000) / 10;
    const label = Number.isInteger(lakhs) ? String(lakhs) : lakhs.toFixed(1);
    return `${label}L+`;
  }
  const crores = Math.floor(whole / 1000000) / 10;
  const label = Number.isInteger(crores) ? String(crores) : crores.toFixed(1);
  return `${label}Cr+`;
}

export function formatStatsAsOf(iso: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!match) return "";
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return "";
  }
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}

function optionalCount(value: unknown): number | null {
  if (value == null) return null;
  if (typeof value !== "number") return null;
  return wholeCount(value);
}

export function parsePublicStats(body: unknown): ZintlePublicStats | null {
  if (!body || typeof body !== "object") return null;
  const row = body as Record<string, unknown>;
  if (typeof row.asOf !== "string" || formatStatsAsOf(row.asOf) === "") {
    return null;
  }
  return {
    asOf: row.asOf,
    timezone: typeof row.timezone === "string" ? row.timezone : "Asia/Kolkata",
    conversations: optionalCount(row.conversations),
    people: optionalCount(row.people),
    peopleWhoCameBack: optionalCount(row.peopleWhoCameBack),
    livePersonas: optionalCount(row.livePersonas),
  };
}

export function proofItems(stats: ZintlePublicStats): ProofItem[] {
  const specs: Array<[number | null, string]> = [
    [stats.conversations, "conversations"],
    [stats.people, "people"],
  ];
  return specs.flatMap(([count, label]) => {
    if (count == null) return [];
    const value = formatPublicCount(count);
    return value ? [{ value, label }] : [];
  });
}
