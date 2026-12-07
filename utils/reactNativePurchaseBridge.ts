/**
 * Tells the host Android WebView that a coin purchase succeeded, so the app
 * can log a Firebase in-app event. Free trials are not signaled.
 */

export const COIN_PAYMENT_SUCCESS_TYPE = "COIN_PAYMENT_SUCCESS";

export type NativeCoinPurchaseSuccess = {
  purchase_kind: "one_time" | "subscription";
  coin_pack_id: number;
  amount: number;
  currency: "INR";
  coin_quantity: number;
  order_id: string;
  transaction_id: string;
  organisation_id: string;
  mandate_uuid?: string;
  is_subscription?: true;
  is_free_trial?: true;
};

export function shouldNotifyNativePurchaseSuccess(args: {
  isFreeTrial?: boolean;
}): boolean {
  return args.isFreeTrial !== true;
}

export function buildCoinPurchaseSuccessMessage(
  payload: NativeCoinPurchaseSuccess,
): string {
  const body: Record<string, string | number | boolean> = {
    purchase_kind: payload.purchase_kind,
    coin_pack_id: payload.coin_pack_id,
    amount: payload.amount,
    currency: payload.currency,
    coin_quantity: payload.coin_quantity,
    order_id: payload.order_id,
    transaction_id: payload.transaction_id,
    organisation_id: payload.organisation_id,
  };
  if (payload.mandate_uuid) body.mandate_uuid = payload.mandate_uuid;
  if (payload.is_subscription === true) body.is_subscription = true;
  return JSON.stringify({
    type: COIN_PAYMENT_SUCCESS_TYPE,
    payload: body,
  });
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

export function notifyNativeCoinPurchaseSuccess(
  payload: NativeCoinPurchaseSuccess,
): void {
  if (
    !shouldNotifyNativePurchaseSuccess({
      isFreeTrial: payload.is_free_trial === true,
    })
  ) {
    return;
  }
  postToReactNative(buildCoinPurchaseSuccessMessage(payload));
}
