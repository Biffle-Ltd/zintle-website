let refreshCoinStore: (() => void) | null = null;
let refreshSubscriptionPlans: (() => void) | null = null;

export function setCoinStoreRefresh(callback: (() => void) | null): void {
  refreshCoinStore = callback;
}

export function setSubscriptionPlansRefresh(
  callback: (() => void) | null,
): void {
  refreshSubscriptionPlans = callback;
}

export function refreshCoinStoreCatalog(): void {
  refreshCoinStore?.();
  refreshSubscriptionPlans?.();
}
