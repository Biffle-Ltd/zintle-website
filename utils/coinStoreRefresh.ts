let refreshCoinStore: (() => void) | null = null;
let refreshSubscriptionPlans: (() => void) | null = null;
let refreshCoinBalance: (() => void) | null = null;

export function setCoinStoreRefresh(callback: (() => void) | null): void {
  refreshCoinStore = callback;
}

export function setSubscriptionPlansRefresh(
  callback: (() => void) | null,
): void {
  refreshSubscriptionPlans = callback;
}

export function setCoinBalanceRefresh(callback: (() => void) | null): void {
  refreshCoinBalance = callback;
}

export function refreshCoinStoreBalance(): void {
  refreshCoinBalance?.();
}

export function refreshCoinStoreCatalog(): void {
  refreshCoinStore?.();
  refreshSubscriptionPlans?.();
}
