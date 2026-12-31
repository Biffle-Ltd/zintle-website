import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  eventDestinations,
  measurementIdForApp,
  readAnalyticsUserId,
  shouldSendEventToGoogleAnalytics,
  stripUrlForAnalytics,
  toGoogleAnalyticsParams,
} from "./googleAnalyticsParams.ts";

describe("toGoogleAnalyticsParams", () => {
  it("flattens event_info and drops contact details", () => {
    const params = toGoogleAnalyticsParams({
      user_id: 3054930,
      phone_number: "9999999999",
      email: "person@example.com",
      token: "secret-token",
      event_info: {
        plan_id: 10,
        plan_name: "Weekly",
        phone_number: "9999999999",
        price: 49,
      },
    });

    assert.deepEqual(params, {
      user_id: 3054930,
      plan_id: 10,
      plan_name: "Weekly",
      price: 49,
    });
  });

  it("renames session_id and skips nested values", () => {
    const params = toGoogleAnalyticsParams({
      session_id: "abc-session",
      packs: [{ id: 1 }],
      event_info: { nested: { keep: false } },
    });

    assert.equal(params.event_session_id, "abc-session");
    assert.equal(params.session_id, undefined);
    assert.equal(params.packs, undefined);
    assert.equal(params.nested, undefined);
  });

  it("truncates long strings and drops non-finite numbers", () => {
    const params = toGoogleAnalyticsParams({
      message: "x".repeat(140),
      score: Number.NaN,
      passed: true,
    });

    assert.equal(params.message, "x".repeat(100));
    assert.equal(params.score, undefined);
    assert.equal(params.passed, "true");
  });
});

describe("readAnalyticsUserId", () => {
  it("reads a numeric or string user id", () => {
    assert.equal(readAnalyticsUserId({ user_id: 42 }), "42");
    assert.equal(readAnalyticsUserId({ user_id: " 7 " }), "7");
    assert.equal(readAnalyticsUserId({ user_id: "" }), undefined);
  });
});

describe("stripUrlForAnalytics", () => {
  it("keeps the path and drops the query, where the login token lives", () => {
    assert.equal(
      stripUrlForAnalytics(
        "https://www.zintle.ai/campaign/call/incoming?id=secret-jwt&organisation_id=BIFFLE1234#step",
      ),
      "https://www.zintle.ai/campaign/call/incoming",
    );
  });

  it("keeps the Google click id and utm parameters, and still drops the login token", () => {
    const stripped = stripUrlForAnalytics(
      "https://www.zintle.ai/campaign/call?id=secret-jwt&GCLID=CLICK123&gbraid=GB1&gad_source=1&utm_source=google&utm_medium=cpc&organisation_id=ZINTEL1234#step",
    );
    const url = new URL(stripped ?? "");
    assert.equal(url.origin + url.pathname, "https://www.zintle.ai/campaign/call");
    assert.equal(url.searchParams.get("gclid"), "CLICK123");
    assert.equal(url.searchParams.get("gbraid"), "GB1");
    assert.equal(url.searchParams.get("gad_source"), "1");
    assert.equal(url.searchParams.get("utm_source"), "google");
    assert.equal(url.searchParams.get("utm_medium"), "cpc");
    assert.equal(url.searchParams.get("id"), null);
    assert.equal(url.searchParams.get("organisation_id"), null);
    assert.equal(url.hash, "");
  });

  it("drops attribution parameters instead of cutting them when the address is too long", () => {
    const path = "a".repeat(900);
    const stripped = stripUrlForAnalytics(
      `https://preview.example.com/${path}?gclid=${"C".repeat(80)}&id=secret-jwt`,
    );
    assert.equal(stripped, `https://preview.example.com/${path}`);
  });

  it("caps a very long address at the GA page_location limit", () => {
    const stripped = stripUrlForAnalytics(
      `https://preview.example.com/${"a".repeat(1100)}?id=secret`,
    );
    assert.equal(stripped?.length, 1000);
    assert.equal(stripped?.includes("secret"), false);
  });
});

describe("measurementIdForApp", () => {
  const ids = { biffle: "G-BIFFLE", cheebo: "G-CHEEBO", zintle: "G-ZINTLE" };

  it("routes each app to its own stream", () => {
    assert.equal(measurementIdForApp("biffle", ids), "G-BIFFLE");
    assert.equal(measurementIdForApp("cheebo", ids), "G-CHEEBO");
    assert.equal(measurementIdForApp("zintle", ids), "G-ZINTLE");
  });

  it("skips an app with a blank id instead of using another stream", () => {
    assert.equal(measurementIdForApp("cheebo", { ...ids, cheebo: "  " }), "");
    assert.equal(measurementIdForApp("zintle", { ...ids, zintle: "  " }), "");
  });
});

describe("shouldSendEventToGoogleAnalytics", () => {
  it("skips CoinPaymentSuccess and keeps the other website events", () => {
    assert.equal(shouldSendEventToGoogleAnalytics("CoinPaymentSuccess"), false);
    assert.equal(shouldSendEventToGoogleAnalytics(" coin_payment_initiated "), true);
    assert.equal(shouldSendEventToGoogleAnalytics("campaign_start_trial"), true);
  });
});

describe("eventDestinations", () => {
  const ids = {
    biffle: "G-L0FC4C1CNH",
    cheebo: "G-TGVZ3C5KE6",
    zintle: "G-E4FZG2DNR8",
    ads: "AW-17856068683",
    cheeboAds: "",
  };

  it("keeps the Ads tag separate from the app measurement id", () => {
    const zintle = eventDestinations("zintle", ids);
    assert.equal(zintle.measurementId, "G-E4FZG2DNR8");
    assert.equal(zintle.adsId, "AW-17856068683");

    const biffle = eventDestinations("biffle", ids);
    assert.equal(biffle.measurementId, "G-L0FC4C1CNH");
    assert.equal(biffle.adsId, "AW-17856068683");
    assert.notEqual(biffle.measurementId, biffle.adsId);
  });

  it("never sends Cheebo's events to the Ads tag Biffle and Zintle share", () => {
    assert.deepEqual(eventDestinations("cheebo", ids), {
      measurementId: "G-TGVZ3C5KE6",
      adsId: "",
    });
    const own = eventDestinations("cheebo", { ...ids, cheeboAds: "AW-CHEEBO" });
    assert.equal(own.adsId, "AW-CHEEBO");
  });
});
