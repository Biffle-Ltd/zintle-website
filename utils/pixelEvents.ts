/**
 * Meta Pixel custom events for /coins (see pixel-events.md).
 * Sends only when the page was opened with a non-empty `id` query param (JWT / token).
 * `id`, `user`, `device_info` and `app_info` come from utils/privateQuery.ts.
 *
 * Product defaults (confirm with stakeholders if needed):
 * - Optional user profile: URL query `user` (JSON, URI-encoded) for user_id / phone_number / email.
 * - Optional `device_info` / `app_info` (JSON, URI-encoded) for analytics + device_id resolution.
 * - coin_payment_failed: only when payment_status === "FAILED" (not CANCELLED / PENDING / etc.).
 * - payment_gateway / payment_method: matches getPaymentGatewayFromUrl() in index.tsx.
 */

import { getPaymentGatewayFromUrl } from "./paymentGateway";
import { sendCoinAnalyticsEvent } from "./coinAnalyticsApi";
import { sendMetaPixelCustomEvent } from "./metaPixel";
import { getOrganisationIdFromSearch } from "./organisationIdFromUrl";
import { readQueryWithPrivate } from "./privateQuery";

export type DeviceInfo = {
  platform: string;
  os_version: string;
  device_model: string;
  device_id: string;
  device_name: string;
};

export type AppInfo = {
  app_version: string;
  app_build: string;
  firebase_instance_id: string;
};

export type ParsedCoinPixelContext = {
  token: string;
  phone_number: string;
  email: string;
  user_id: number | string | null;
  device_id: string;
  platform: "web" | "android" | "ios";
  deviceInfo: DeviceInfo;
  appInfo: AppInfo;
  organisation_id: string;
  surface: CoinPurchaseSurface | null;
};

export type CoinPackForAnalytics = {
  id: number;
  name?: string;
  coins: number;
  price: number;
  bonus_coins?: number;
  base_coins?: number;
  bonus_pct?: number | null;
  is_subscription?: boolean;
  is_limited_plan?: boolean;
  is_free_trial?: boolean;
};

export enum CoinPixelEventName {
  CoinStoreViewed = "coin_store_viewed",
  QuickRechargePopupViewed = "quick_recharge_popup_viewed",
  CoinPackSelected = "coin_pack_selected",
  CoinCtaClicked = "coin_cta_clicked",
  CoinPaymentInitiated = "coin_payment_initiated",
  CoinPaymentSuccess = "CoinPaymentSuccess",
  CoinPaymentFailed = "coin_payment_failed",
  IframeLoaded = "iframe_loaded",
  WelcomeBackOfferViewed = "welcome_back_offer_viewed",
}

/** Gateway value for `iframe_loaded` (lowercase, matches product analytics). */
export type IframeLoadedPaymentGateway = "phonepe" | "easebuzz";

/** Where the coin purchase UI was shown (analytics "real estate"). */
export type CoinPurchaseSurface =
  | "coin_store"
  | "initiate_call_coin_popup"
  | "initiate_chat_coin_popup"
  | "in_call_coin_popup"
  | "in_chat_coin_popup"
  | "top_creators_coin_popup"
  | "welcome_back_offer";

const COIN_PURCHASE_SURFACES: ReadonlySet<CoinPurchaseSurface> = new Set([
  "coin_store",
  "initiate_call_coin_popup",
  "initiate_chat_coin_popup",
  "in_call_coin_popup",
  "in_chat_coin_popup",
  "top_creators_coin_popup",
  "welcome_back_offer",
]);

/** Pre-session popups — default ₹100 weekly or one-time pack to *start* call/chat. */
export function isStartSessionCoinPopupSurface(
  surface: string | null | undefined,
): boolean {
  return (
    surface === "initiate_call_coin_popup" ||
    surface === "initiate_chat_coin_popup" ||
    surface === "top_creators_coin_popup"
  );
}

/** Ongoing call/chat — default ₹149 pack to *continue*. */
export function isInSessionCoinPopupSurface(
  surface: string | null | undefined,
): boolean {
  return surface === "in_call_coin_popup" || surface === "in_chat_coin_popup";
}

/** Surfaces that are chat-first (default callType / UI label). */
export function isChatCoinPopupSurface(
  surface: string | null | undefined,
): boolean {
  return (
    surface === "initiate_chat_coin_popup" || surface === "in_chat_coin_popup"
  );
}

/** Surfaces that are call-first (audio/video); UI still shows "call". */
export function isCallCoinPopupSurface(
  surface: string | null | undefined,
): boolean {
  return (
    surface === "initiate_call_coin_popup" ||
    surface === "in_call_coin_popup" ||
    surface === "top_creators_coin_popup"
  );
}

function isWelcomeBackOfferPath(pathname?: string): boolean {
  if (!pathname) return false;
  return pathname.replace(/\/+$/, "") === "/welcome-back-offer";
}

function searchParamsFromSearch(search: string): URLSearchParams {
  const query = search.startsWith("?") ? search.slice(1) : search;
  return new URLSearchParams(query);
}

/** `surface` query param, or null when missing/invalid. */
export function coinPurchaseSurfaceFromSearch(
  search: string,
): CoinPurchaseSurface | null {
  const raw = searchParamsFromSearch(search).get("surface")?.trim().toLowerCase();
  if (raw && COIN_PURCHASE_SURFACES.has(raw as CoinPurchaseSurface)) {
    return raw as CoinPurchaseSurface;
  }
  return null;
}

function resolveCoinPurchaseSurface(
  search: string,
  pathname?: string,
): CoinPurchaseSurface | null {
  const fromUrl = coinPurchaseSurfaceFromSearch(search);
  if (fromUrl) return fromUrl;
  if (isWelcomeBackOfferPath(pathname)) return "welcome_back_offer";
  return null;
}

const CURRENCY = "INR";

/** Unix epoch milliseconds. */
function eventTimestampUnixMs(): number {
  return Date.now();
}

function parseJsonQueryParam(
  params: URLSearchParams,
  key: string,
): Record<string, unknown> {
  const raw = params.get(key);
  if (!raw) return {};
  try {
    const decoded = decodeURIComponent(raw.replace(/\+/g, " "));
    const obj = JSON.parse(decoded) as unknown;
    return obj && typeof obj === "object"
      ? (obj as Record<string, unknown>)
      : {};
  } catch {
    return {};
  }
}

const ANALYTICS_UNKNOWN = "unknown";

function strField(obj: Record<string, unknown>, key: string): string {
  const v = obj[key];
  return v != null ? String(v) : "";
}

/** Fallback for analytics `device_info` / `app_info` when a query field is absent. */
function strFieldOrUnknown(obj: Record<string, unknown>, key: string): string {
  const v = strField(obj, key).trim();
  return v || ANALYTICS_UNKNOWN;
}

function normalizePlatform(raw: string): "web" | "android" | "ios" {
  const s = raw.trim().toLowerCase();
  if (s === "android" || s === "ios" || s === "web") return s;
  return "web";
}

export function isQuickRechargeFromSearch(search: string): boolean {
  return (
    searchParamsFromSearch(search).get("quick_recharge")?.toLowerCase() ===
    "true"
  );
}

function buildBaseEventParams(
  ctx: ParsedCoinPixelContext,
): Record<string, unknown> {
  return {
    user_id: ctx.user_id,
    event_timestamp: eventTimestampUnixMs(),
    device_id: ctx.device_id,
    platform: ctx.platform,
    surface: ctx.surface,
  };
}

function buildStoreViewedEventParams(
  ctx: ParsedCoinPixelContext,
  packs: CoinPackForAnalytics[],
): Record<string, unknown> {
  return {
    ...buildBaseEventParams(ctx),
    event_info: {
      coin_packs: packs.map((p) => ({
        id: p.id,
        name: p.name ?? "",
        ...(p.is_free_trial
          ? { is_free_trial: true, is_subscription: true }
          : {}),
      })),
    },
  };
}

function buildCoinPackSelectedEventInfo(
  pack: CoinPackForAnalytics,
  position: number,
  options?: { selected_by_default?: boolean },
): Record<string, unknown> {
  return {
    coinpack_id: pack.id,
    coins: pack.coins,
    bonus_coins: pack.bonus_coins ?? 0,
    ...(typeof pack.base_coins === "number" ? { base_coins: pack.base_coins } : {}),
    price: pack.price,
    currency: CURRENCY,
    bonus_pct: pack.bonus_pct === undefined ? false : pack.bonus_pct,
    is_limited_plan: pack.is_limited_plan === true,
    position,
    ...(pack.is_subscription ? { is_subscription: true } : {}),
    ...(pack.is_free_trial ? { is_free_trial: true } : {}),
    ...(options?.selected_by_default ? { selected_by_default: true } : {}),
  };
}

function buildCoinPaymentInitiatedEventInfo(
  pack: CoinPackForAnalytics,
): Record<string, unknown> {
  return {
    coinpack_id: pack.id,
    coins: pack.coins,
    price: pack.price,
    currency: CURRENCY,
    payment_gateway: getPaymentGatewayFromUrl(),
    ...(pack.is_subscription ? { is_subscription: true } : {}),
    ...(pack.is_free_trial ? { is_free_trial: true } : {}),
  };
}

/** Parse optional `user` JSON (URL-encoded) from query; `id` must be present to allow pixels. */
export function parseCoinPixelContext(
  search: string,
  pathname?: string,
): ParsedCoinPixelContext | null {
  const params = readQueryWithPrivate(search, pathname);
  const id = params.get("id");
  if (!id || !String(id).trim()) return null;

  let user_id: number | string | null = null;
  let phone_number = "";
  let email = "";

  const rawUser = params.get("user");
  if (rawUser) {
    try {
      const decoded = decodeURIComponent(rawUser.replace(/\+/g, " "));
      const user = JSON.parse(decoded) as Record<string, unknown>;
      if (user && typeof user === "object") {
        if (user.id != null) user_id = user.id as number | string;
        if (user.phone_number != null) phone_number = String(user.phone_number);
        if (user.email != null) email = String(user.email);
      }
    } catch {
      // ignore malformed user blob
    }
  }

  const deviceInfoRaw = parseJsonQueryParam(params, "device_info");
  const deviceInfo: DeviceInfo = {
    platform: strFieldOrUnknown(deviceInfoRaw, "platform"),
    os_version: strFieldOrUnknown(deviceInfoRaw, "os_version"),
    device_model: strFieldOrUnknown(deviceInfoRaw, "device_model"),
    device_id: strFieldOrUnknown(deviceInfoRaw, "device_id"),
    device_name: strFieldOrUnknown(deviceInfoRaw, "device_name"),
  };

  const appInfoRaw = parseJsonQueryParam(params, "app_info");
  const appInfo: AppInfo = {
    app_version: strFieldOrUnknown(appInfoRaw, "app_version"),
    app_build: strFieldOrUnknown(appInfoRaw, "app_build"),
    firebase_instance_id: strFieldOrUnknown(appInfoRaw, "firebase_instance_id"),
  };

  const platform = normalizePlatform(deviceInfo.platform);

  const organisation_id = getOrganisationIdFromSearch(search, pathname);
  const surface = resolveCoinPurchaseSurface(search, pathname);

  return {
    token: id,
    phone_number,
    email,
    user_id,
    device_id: deviceInfo.device_id,
    platform,
    deviceInfo,
    appInfo,
    organisation_id,
    surface,
  };
}

export function sendPixelEvent(
  organisationId: string,
  eventName: CoinPixelEventName,
  payload: Record<string, unknown>,
): void {
  sendMetaPixelCustomEvent(organisationId, eventName, payload);
}

function sendCoinEvent(
  ctx: ParsedCoinPixelContext,
  eventName: CoinPixelEventName,
  eventParams: Record<string, unknown>,
): void {
  sendPixelEvent(ctx.organisation_id, eventName, eventParams);
  sendCoinAnalyticsEvent(ctx, eventName, eventParams);
}

export function sendCoinStoreViewed(
  ctx: ParsedCoinPixelContext | null,
  packs: CoinPackForAnalytics[],
): void {
  if (!ctx) return;
  const eventParams = buildStoreViewedEventParams(ctx, packs);
  sendCoinEvent(ctx, CoinPixelEventName.CoinStoreViewed, eventParams);
}

export function sendQuickRechargePopupViewed(
  ctx: ParsedCoinPixelContext | null,
  packs: CoinPackForAnalytics[],
): void {
  if (!ctx) return;
  const eventParams = buildStoreViewedEventParams(ctx, packs);
  sendCoinEvent(ctx, CoinPixelEventName.QuickRechargePopupViewed, eventParams);
}

export type CoinCtaName = "pack" | "more_plans" | "coin_balance" | "help";

export function sendCoinCtaClicked(
  ctx: ParsedCoinPixelContext | null,
  args: { cta: CoinCtaName; pack?: CoinPackForAnalytics },
): void {
  if (!ctx) return;
  const eventParams: Record<string, unknown> = {
    ...buildBaseEventParams(ctx),
    event_info: {
      cta: args.cta,
      ...(args.pack
        ? {
            coinpack_id: args.pack.id,
            coins: args.pack.coins,
            base_coins: args.pack.base_coins ?? args.pack.coins,
            bonus_coins: args.pack.bonus_coins ?? 0,
            bonus_pct: args.pack.bonus_pct ?? null,
            price: args.pack.price,
            currency: CURRENCY,
            ...(args.pack.is_subscription ? { is_subscription: true } : {}),
            ...(args.pack.is_free_trial ? { is_free_trial: true } : {}),
          }
        : {}),
    },
  };
  sendCoinEvent(ctx, CoinPixelEventName.CoinCtaClicked, eventParams);
}

export function sendCoinPackSelected(
  ctx: ParsedCoinPixelContext | null,
  pack: CoinPackForAnalytics,
  position: number,
  options?: { selected_by_default?: boolean },
): void {
  if (!ctx) return;
  const eventParams: Record<string, unknown> = {
    ...buildBaseEventParams(ctx),
    event_info: buildCoinPackSelectedEventInfo(pack, position, options),
  };
  sendCoinEvent(ctx, CoinPixelEventName.CoinPackSelected, eventParams);
}

export function sendCoinPaymentInitiated(
  ctx: ParsedCoinPixelContext | null,
  pack: CoinPackForAnalytics,
): void {
  if (!ctx) return;
  const eventParams: Record<string, unknown> = {
    ...buildBaseEventParams(ctx),
    event_info: buildCoinPaymentInitiatedEventInfo(pack),
  };
  sendCoinEvent(ctx, CoinPixelEventName.CoinPaymentInitiated, eventParams);
}

export function sendCoinPaymentSuccess(
  ctx: ParsedCoinPixelContext | null,
  args: {
    order_id: string;
    transaction_id: string;
    amount: number;
    coin_pack_id: number;
    coin_quantity: number;
    mandate_uuid?: string;
    is_subscription?: boolean;
    is_free_trial?: boolean;
  },
): void {
  if (!ctx) return;
  const eventParams: Record<string, unknown> = {
    user_id: ctx.user_id,
    transaction_id: args.transaction_id,
    order_id: args.order_id,
    amount: args.amount,
    currency: CURRENCY,
    coin_pack_id: args.coin_pack_id,
    coin_quantity: args.coin_quantity,
    surface: ctx.surface,
    payment_method: getPaymentGatewayFromUrl(),
    payment_gateway: getPaymentGatewayFromUrl(),
    event_timestamp: eventTimestampUnixMs(),
    platform: ctx.platform,
    device_id: ctx.device_id,
    ...(args.mandate_uuid ? { mandate_uuid: args.mandate_uuid } : {}),
    ...(args.is_subscription ? { is_subscription: true } : {}),
    ...(args.is_free_trial ? { is_free_trial: true } : {}),
  };
  sendCoinEvent(ctx, CoinPixelEventName.CoinPaymentSuccess, eventParams);
}

export function sendCoinPaymentFailed(
  ctx: ParsedCoinPixelContext | null,
  args: {
    failure_reason?: string;
    coin_pack_id?: number;
    is_subscription?: boolean;
    is_free_trial?: boolean;
  },
): void {
  if (!ctx) return;
  const eventParams: Record<string, unknown> = {
    user_id: ctx.user_id,
    currency: CURRENCY,
    failure_reason: args.failure_reason ?? "",
    surface: ctx.surface,
    payment_method: getPaymentGatewayFromUrl(),
    payment_gateway: getPaymentGatewayFromUrl(),
    event_timestamp: eventTimestampUnixMs(),
    platform: ctx.platform,
    device_id: ctx.device_id,
    ...(args.coin_pack_id != null ? { coin_pack_id: args.coin_pack_id } : {}),
    ...(args.is_subscription ? { is_subscription: true } : {}),
    ...(args.is_free_trial ? { is_free_trial: true } : {}),
  };
  sendCoinEvent(ctx, CoinPixelEventName.CoinPaymentFailed, eventParams);
}

/** Fired once when PhonePe / Easebuzz checkout iframe finishes loading. */
export function sendIframeLoaded(
  ctx: ParsedCoinPixelContext | null,
  paymentGateway: IframeLoadedPaymentGateway,
): void {
  if (!ctx) return;
  const eventParams: Record<string, unknown> = {
    ...buildBaseEventParams(ctx),
    event_info: {
      payment_gateway: paymentGateway,
    },
  };
  sendCoinEvent(ctx, CoinPixelEventName.IframeLoaded, eventParams);
}

export type WelcomeBackOfferViewedInfo = {
  is_eligible?: boolean;
  load_error?: boolean;
  coin_pack: WelcomeBackCoinPackForAnalytics | null;
};

export type WelcomeBackCoinPackForAnalytics = {
  id: number;
  name: string;
  amount: number;
  coin_value: number;
};

function welcomeBackPackToAnalytics(
  pack: WelcomeBackCoinPackForAnalytics | null,
): Record<string, unknown> | null {
  if (!pack) return null;
  return {
    id: pack.id,
    name: pack.name,
    amount: pack.amount,
    coin_value: pack.coin_value,
  };
}

export function sendWelcomeBackOfferViewed(
  ctx: ParsedCoinPixelContext | null,
  info: WelcomeBackOfferViewedInfo,
): void {
  if (!ctx) return;
  const eventParams: Record<string, unknown> = {
    ...buildBaseEventParams(ctx),
    event_info: {
      ...(info.load_error
        ? { load_error: true }
        : { is_eligible: info.is_eligible ?? false }),
      coin_pack: welcomeBackPackToAnalytics(info.coin_pack),
    },
  };
  sendCoinEvent(ctx, CoinPixelEventName.WelcomeBackOfferViewed, eventParams);
}
