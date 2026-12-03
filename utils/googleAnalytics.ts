import { isBiffleOrganisationId } from "./organisationIdFromUrl";
import {
  measurementIdForOrganisation,
  readAnalyticsUserId,
  stripUrlForAnalytics,
  toGoogleAnalyticsParams,
} from "./googleAnalyticsParams";

const BIFFLE_APP_NAME = "biffle-analytics";
const ZINTLE_APP_NAME = "zintle-analytics";

type AnalyticsInstance = import("firebase/analytics").Analytics;

const analyticsByAppName = new Map<string, Promise<AnalyticsInstance | null>>();

function readEnv(name: string): string {
  const env = import.meta.env as Record<string, string | undefined> | undefined;
  return env?.[name]?.trim() ?? "";
}

function measurementIdFor(organisationId: string): string {
  return measurementIdForOrganisation(organisationId, {
    biffle: readEnv("VITE_FIREBASE_MEASUREMENT_ID"),
    zintle: readEnv("VITE_FIREBASE_ZINTLE_MEASUREMENT_ID"),
  });
}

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

function loadAnalytics(
  appName: string,
  measurementId: string,
): Promise<AnalyticsInstance | null> {
  const existing = analyticsByAppName.get(appName);
  if (existing) return existing;

  const options = firebaseOptions(measurementId);
  if (!options) {
    const skipped = Promise.resolve(null);
    analyticsByAppName.set(appName, skipped);
    return skipped;
  }

  const ready = (async () => {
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
      getApps().find((existingApp) => existingApp.name === appName) ??
      initializeApp(options, appName);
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

  analyticsByAppName.set(appName, ready);
  return ready;
}

function enqueueGoogleAnalyticsEventNow(args: {
  organisationId: string;
  eventName: string;
  params?: Record<string, unknown>;
}): void {
  const eventName = args.eventName.trim();
  const measurementId = measurementIdFor(args.organisationId);
  if (!eventName || !measurementId) return;

  const appName = isBiffleOrganisationId(args.organisationId)
    ? BIFFLE_APP_NAME
    : ZINTLE_APP_NAME;
  const userId = readAnalyticsUserId(args.params);
  const params = toGoogleAnalyticsParams(args.params);
  const location = pageLocation();
  if (location && Object.keys(params).length < 25) {
    params.page_location = location;
  }

  void loadAnalytics(appName, measurementId)
    .then(async (analytics) => {
      if (!analytics) return;
      const { logEvent, setUserId } = await import("firebase/analytics");
      if (userId) setUserId(analytics, userId);
      logEvent(analytics, eventName, params);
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
