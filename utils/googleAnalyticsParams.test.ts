import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  measurementIdForOrganisation,
  readAnalyticsUserId,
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

  it("caps a very long address at the GA page_location limit", () => {
    const stripped = stripUrlForAnalytics(
      `https://preview.example.com/${"a".repeat(1100)}?id=secret`,
    );
    assert.equal(stripped?.length, 1000);
    assert.equal(stripped?.includes("secret"), false);
  });
});

describe("measurementIdForOrganisation", () => {
  const ids = { biffle: "G-BIFFLE", zintle: "G-ZINTLE" };

  it("routes Biffle and Zintle to different streams", () => {
    assert.equal(measurementIdForOrganisation("BIFFLE1234", ids), "G-BIFFLE");
    assert.equal(measurementIdForOrganisation("biffle1234", ids), "G-BIFFLE");
    assert.equal(measurementIdForOrganisation("ZINTEL1234", ids), "G-ZINTLE");
  });

  it("treats a blank Zintle id as not configured", () => {
    assert.equal(
      measurementIdForOrganisation("ZINTEL1234", { biffle: "G-BIFFLE", zintle: "  " }),
      "",
    );
  });
});
