/** Gateway status, trimmed and uppercased. Empty and non-strings are absent. */
export function normalizeCoinPaymentStatus(
  status: unknown,
): string | undefined {
  if (typeof status !== "string") return undefined;
  const normalized = status.trim().toUpperCase();
  return normalized.length > 0 ? normalized : undefined;
}

/**
 * Keep asking the gateway. A missing status is a transport blip, not a
 * terminal result, so the poll must not drop the tracked purchase.
 */
export function shouldKeepPollingCoinPayment(
  status: string | undefined,
): boolean {
  const normalized = normalizeCoinPaymentStatus(status);
  return (
    normalized == null ||
    normalized === "PENDING" ||
    normalized === "INITIATED"
  );
}

/** First string wins, including "". Non-strings are skipped. */
export function coinPaymentFailureReason(...values: unknown[]): string {
  for (const value of values) {
    if (typeof value === "string") return value;
  }
  return "";
}
