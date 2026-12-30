import { resolveAppId } from "./appIdFromUrl.ts";
import {
  eventDestinations,
  readAnalyticsUserId,
  shouldSendEventToGoogleAnalytics,
  stripUrlForAnalytics,
  toGoogleAnalyticsParams,
} from "./googleAnalyticsParams.ts";

const BIFFLE_APP_NAME = "biffle-analytics";

type AnalyticsInstance = import("firebase/analytics").Analytics;

let analyticsReady: Promise<AnalyticsInstance | null> | null = null;

function readEnv(name: string): string {
  const env = import.meta.env as Record<string, string | undefined> | undefined;
  return env?.[name]?.trim() ?? "";
}

function destinationsFor(organisationId: string): {
  measurementId: string;
  adsId: string;
} {
  const search = typeof window === "undefined" ? "" : window.location.search;
  return eventDestinations(resolveAppId(organisationId, search), {
    biffle: readEnv("VITE_FIREBASE_MEASUREMENT_ID"),
    cheebo: readEnv("VITE_FIREBASE_CHEEBO_MEASUREMENT_ID"),
    zintle: readEnv("VITE_FIREBASE_ZINTLE_MEASUREMENT_ID"),
    ads: readEnv("VITE_GOOGLE_ADS_ID"),
  });
}

let configuredAdsId = "";

function pageLocation(): string | undefined {
  if (typeof window === "undefined") return undefined;
  return stripUrlForAnalytics(window.location.href);
}

function pageReferrer(): string | undefined {
  if (typeof document === "undefined" || !document.referrer) return undefined;
  return stripUrlForAnalytics(document.referrer);
}

function firebaseOptions(measurementId: string) {
  const apiKey = readEnv("VITE_FIREBASE_API_KEY");
  const appId = readEnv("VITE_FIREBASE_APP_ID");
  const projectId = readEnv("VITE_FIREBASE_PROJECT_ID");
  if (!apiKey || !appId || !projectId || !measurementId) return null;
  return {
    apiKey,
    appId,
    projectId,
    measurementId,
    authDomain:
      readEnv("VITE_FIREBASE_AUTH_DOMAIN") || `${projectId}.firebaseapp.com`,
  };
}

function analyticsConfig(): Record<string, unknown> {
  const config: Record<string, unknown> = { send_page_view: false };
  const location = pageLocation();
  if (location) config.page_location = location;
  const referrer = pageReferrer();
  if (referrer) config.page_referrer = referrer;
  if (import.meta.env?.DEV) config.debug_mode = true;
  return config;
}

function isAlreadyInitialized(err: unknown): boolean {
  return (
    typeof err === "object" &&
    err !== null &&
    "code" in err &&
    (err as { code?: string }).code === "analytics/already-initialized"
  );
}

function loadAnalytics(): Promise<AnalyticsInstance | null> {
  if (analyticsReady) return analyticsReady;

  // One Firebase web app loads gtag. Events are then routed with send_to.
  const bootstrapId =
    readEnv("VITE_FIREBASE_MEASUREMENT_ID") ||
    readEnv("VITE_FIREBASE_ZINTLE_MEASUREMENT_ID");
  const options = firebaseOptions(bootstrapId);
  if (!options) {
    analyticsReady = Promise.resolve(null);
    return analyticsReady;
  }

  analyticsReady = (async () => {
    const { getApps, initializeApp } = await import("firebase/app");
    const { getAnalytics, initializeAnalytics, isSupported } = await import(
      "firebase/analytics"
    );
    if (!(await isSupported())) {
      console.warn(
        "[google analytics] skipped: cookies or IndexedDB are unavailable",
      );
      return null;
    }
    const app =
      getApps().find((existingApp) => existingApp.name === BIFFLE_APP_NAME) ??
      initializeApp(options, BIFFLE_APP_NAME);
    try {
      return initializeAnalytics(app, { config: analyticsConfig() });
    } catch (err) {
      if (isAlreadyInitialized(err)) return getAnalytics(app);
      throw err;
    }
  })().catch((err: unknown) => {
    console.error("[google analytics] init failed", err);
    return null;
  });
  return analyticsReady;
}

function enqueueGoogleAnalyticsEventNow(args: {
  organisationId: string;
  eventName: string;
  params?: Record<string, unknown>;
}): void {
  const eventName = args.eventName.trim();
  if (!eventName || !shouldSendEventToGoogleAnalytics(eventName)) return;
  const { measurementId, adsId } = destinationsFor(args.organisationId);
  if (!measurementId) return;

  const userId = readAnalyticsUserId(args.params);
  const params = toGoogleAnalyticsParams(args.params);
  const location = pageLocation();
  if (location && Object.keys(params).length < 25) {
    params.page_location = location;
  }

  void loadAnalytics()
    .then(async (analytics) => {
      if (!analytics) return;
      const { logEvent, setUserId } = await import("firebase/analytics");
      if (userId) setUserId(analytics, userId);
      const gtag = (
        window as Window & { gtag?: (...args: unknown[]) => void }
      ).gtag;
      // The shared Firebase web app is registered to the Biffle stream.
      // Send to the app's measurement id, then to the Ads tag.
      if (typeof gtag === "function") {
        const location = pageLocation();
        if (location) gtag("set", { page_location: location });
        gtag("config", measurementId, { send_page_view: false });
        gtag("event", eventName, { ...params, send_to: measurementId });
        if (adsId) {
          if (configuredAdsId !== adsId) {
            gtag("config", adsId, { send_page_view: false });
            configuredAdsId = adsId;
          }
          gtag("event", eventName, { ...params, send_to: adsId });
        }
        return;
      }
      logEvent(analytics, eventName, { ...params, send_to: measurementId });
    })
    .catch((err: unknown) => {
      console.error("[google analytics]", eventName, err);
    });
}

let enqueueImpl = enqueueGoogleAnalyticsEventNow;

/** Tests replace the sender. Production uses the Firebase implementation. */
export function setGoogleAnalyticsEnqueueForTests(
  enqueue: typeof enqueueGoogleAnalyticsEventNow | null,
): void {
  enqueueImpl = enqueue ?? enqueueGoogleAnalyticsEventNow;
}

export function enqueueGoogleAnalyticsEvent(args: {
  organisationId: string;
  eventName: string;
  params?: Record<string, unknown>;
}): void {
  try {
    enqueueImpl(args);
  } catch (err) {
    console.error("[google analytics]", args.eventName, err);
  }
}
