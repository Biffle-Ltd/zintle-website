import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { setGoogleAnalyticsEnqueueForTests } from "./googleAnalytics.ts";
import {
  sendMetaPixelCustomEvent,
  sendMetaPixelPageView,
} from "./metaPixel.ts";

describe("meta pixel also sends Google Analytics", () => {
  afterEach(() => {
    setGoogleAnalyticsEnqueueForTests(null);
  });

  it("forwards a custom event with its Meta name and payload", () => {
    const sent: Array<{
      organisationId: string;
      eventName: string;
      params?: Record<string, unknown>;
    }> = [];
    setGoogleAnalyticsEnqueueForTests((event) => {
      sent.push(event);
    });

    sendMetaPixelCustomEvent("ZINTEL1234", "coin_store_viewed", {
      user_id: 7,
      event_info: { price: 49 },
    });

    assert.deepEqual(sent, [
      {
        organisationId: "ZINTEL1234",
        eventName: "coin_store_viewed",
        params: { user_id: 7, event_info: { price: 49 } },
      },
    ]);
  });

  it("still sends the Meta event when Google Analytics throws", () => {
    const calls: string[] = [];
    const globalWithWindow = globalThis as { window?: { fbq?: (...args: unknown[]) => void } };
    const previousWindow = globalWithWindow.window;
    setGoogleAnalyticsEnqueueForTests(() => {
      throw new Error("analytics failed");
    });
    globalWithWindow.window = {
      fbq: (...args: unknown[]) => {
        calls.push(String(args[2]));
      },
    };

    try {
      sendMetaPixelCustomEvent("ZINTEL1234", "coin_payment_initiated", {
        user_id: 7,
      });
    } finally {
      globalWithWindow.window = previousWindow;
    }

    assert.deepEqual(calls, ["coin_payment_initiated"]);
  });

  it("does not send contact details or tokens to Meta", () => {
    const payloads: unknown[] = [];
    const globalWithWindow = globalThis as { window?: { fbq?: (...args: unknown[]) => void } };
    const previousWindow = globalWithWindow.window;
    setGoogleAnalyticsEnqueueForTests(() => {});
    globalWithWindow.window = {
      fbq: (...args: unknown[]) => {
        payloads.push(args[3]);
      },
    };

    try {
      sendMetaPixelCustomEvent("BIFFLE1234", "campaign_otp_requested", {
        user_id: 7,
        email: "a@b.test",
        event_info: { phone_number: "9999900000", country_code: "91" },
      });
    } finally {
      globalWithWindow.window = previousWindow;
    }

    assert.deepEqual(payloads, [
      { user_id: 7, event_info: { country_code: "91" } },
    ]);
  });

  it("forwards PageView even when the Meta pixel is unavailable", () => {
    const sent: string[] = [];
    setGoogleAnalyticsEnqueueForTests((event) => {
      sent.push(event.eventName);
    });

    sendMetaPixelPageView("BIFFLE1234");

    assert.deepEqual(sent, ["PageView"]);
  });
});
