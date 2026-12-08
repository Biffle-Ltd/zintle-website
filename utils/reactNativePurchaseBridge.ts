/**
 * Tells the host Android WebView about a paid coin purchase, so the app can
 * log a Firebase in-app event. Free trials are not signaled.
 */

export const COIN_PAYMENT_SUCCESS_TYPE = "COIN_PAYMENT_SUCCESS";
export const COIN_PAYMENT_INITIATED_TYPE = "COIN_PAYMENT_INITIATED";
export const COIN_PAYMENT_FAILURE_TYPE = "COIN_PAYMENT_FAILURE";

type NativePurchaseCore = {
  purchase_kind: "one_time" | "subscription";
  coin_pack_id: number;
  amount: number;
  currency: "INR";
  coin_quantity: number;
  organisation_id: string;
  mandate_uuid?: string;
  is_subscription?: true;
  is_free_trial?: true;
};

export type NativeCoinPurchaseSuccess = NativePurchaseCore & {
  order_id: string;
  transaction_id: string;
};

export type NativeCoinPurchaseInitiated = NativePurchaseCore;

export type NativeCoinPurchaseFailure = NativeCoinPurchaseSuccess & {
  failure_reason: string;
};

export function shouldNotifyNativePurchaseSuccess(args: {
  isFreeTrial?: boolean;
}): boolean {
  return args.isFreeTrial !== true;
}

function purchaseBody(
  payload: NativePurchaseCore,
  extra?: Record<string, string | number | boolean>,
): Record<string, string | number | boolean> {
  const body: Record<string, string | number | boolean> = {
    purchase_kind: payload.purchase_kind,
    coin_pack_id: payload.coin_pack_id,
    amount: payload.amount,
    currency: payload.currency,
    coin_quantity: payload.coin_quantity,
    organisation_id: payload.organisation_id,
    ...extra,
  };
  if (payload.mandate_uuid) body.mandate_uuid = payload.mandate_uuid;
  if (payload.is_subscription === true) body.is_subscription = true;
  return body;
}

function envelope(
  type: string,
  payload: Record<string, string | number | boolean>,
): string {
  return JSON.stringify({ type, payload });
}

export function buildCoinPurchaseSuccessMessage(
  payload: NativeCoinPurchaseSuccess,
): string {
  return envelope(
    COIN_PAYMENT_SUCCESS_TYPE,
    purchaseBody(payload, {
      order_id: payload.order_id,
      transaction_id: payload.transaction_id,
    }),
  );
}

export function buildCoinPurchaseInitiatedMessage(
  payload: NativeCoinPurchaseInitiated,
): string {
  return envelope(COIN_PAYMENT_INITIATED_TYPE, purchaseBody(payload));
}

export function buildCoinPurchaseFailureMessage(
  payload: NativeCoinPurchaseFailure,
): string {
  return envelope(
    COIN_PAYMENT_FAILURE_TYPE,
    purchaseBody(payload, {
      order_id: payload.order_id,
      transaction_id: payload.transaction_id,
      failure_reason:
        typeof payload.failure_reason === "string" ? payload.failure_reason : "",
    }),
  );
}

export function postToReactNative(message: string): void {
  if (typeof window === "undefined") return;
  const bridge = window.ReactNativeWebView;
  if (!bridge?.postMessage) return;
  try {
    bridge.postMessage(message);
  } catch {
    // Bridge unavailable.
  }
}

function canNotifyNativePurchase(payload: NativePurchaseCore): boolean {
  if (
    !shouldNotifyNativePurchaseSuccess({
      isFreeTrial: payload.is_free_trial === true,
    })
  ) {
    return false;
  }
  return (
    Number.isFinite(payload.coin_pack_id) &&
    Number.isFinite(payload.amount) &&
    Number.isFinite(payload.coin_quantity)
  );
}

function notifyNativePurchase(
  payload: NativePurchaseCore,
  message: string,
): void {
  if (!canNotifyNativePurchase(payload)) return;
  postToReactNative(message);
}

export function notifyNativeCoinPurchaseSuccess(
  payload: NativeCoinPurchaseSuccess,
): void {
  notifyNativePurchase(payload, buildCoinPurchaseSuccessMessage(payload));
}

export function notifyNativeCoinPurchaseInitiated(
  payload: NativeCoinPurchaseInitiated,
): void {
  notifyNativePurchase(payload, buildCoinPurchaseInitiatedMessage(payload));
}

export function notifyNativeCoinPurchaseFailure(
  payload: NativeCoinPurchaseFailure,
): void {
  notifyNativePurchase(payload, buildCoinPurchaseFailureMessage(payload));
}
