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

  it("sends each app's events to its own pixel and inits Cheebo's once", () => {
    const calls: string[] = [];
    const globalWithWindow = globalThis as unknown as { window?: unknown };
    const previousWindow = globalWithWindow.window;
    setGoogleAnalyticsEnqueueForTests(() => {});
    const open = (search: string) => {
      globalWithWindow.window = {
        location: { search },
        fbq: (...args: unknown[]) => {
          calls.push(args.slice(0, 3).join(" "));
        },
      };
    };

    try {
      open("?app_id=biffle");
      sendMetaPixelPageView("BIFFLE1234");
      open("?app_id=zintle");
      sendMetaPixelPageView("ZINTEL1234");
      open("?app_id=cheebo");
      sendMetaPixelPageView("BIFFLE1234");
      sendMetaPixelCustomEvent("BIFFLE1234", "coin_store_viewed", {});
    } finally {
      globalWithWindow.window = previousWindow;
    }

    assert.deepEqual(calls, [
      "trackSingle 661930529945825 PageView",
      "trackSingle 1223829379897212 PageView",
      "init 2366030100910889",
      "trackSingle 2366030100910889 PageView",
      "trackSingleCustom 2366030100910889 coin_store_viewed",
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
