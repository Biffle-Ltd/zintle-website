import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { afterEach, describe, it } from "node:test";
import vm from "node:vm";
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
        params: { app_id: "zintle", user_id: 7, event_info: { price: 49 } },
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
      { app_id: "biffle", user_id: 7, event_info: { country_code: "91" } },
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

  it("names the app in every event, to Meta and to Google", () => {
    const named: unknown[] = [];
    const globalWithWindow = globalThis as unknown as { window?: unknown };
    const previousWindow = globalWithWindow.window;
    setGoogleAnalyticsEnqueueForTests(({ params }) => {
      named.push(params?.app_id);
    });
    try {
      for (const [appId, organisationId] of [
        ["biffle", "BIFFLE1234"],
        ["cheebo", "BIFFLE1234"],
        ["zintle", "ZINTEL1234"],
      ]) {
        named.length = 0;
        globalWithWindow.window = {
          location: { search: `?app_id=${appId}` },
          fbq: (command: string, _pixel: string, _name: string, payload: { app_id: string }) => {
            if (command !== "init") named.push(payload.app_id);
          },
        };
        sendMetaPixelPageView(organisationId);
        sendMetaPixelCustomEvent(organisationId, "coin_store_viewed", {});
        assert.deepEqual(named, [appId, appId, appId, appId]);
      }
    } finally {
      globalWithWindow.window = previousWindow;
    }
  });

  it("starts no other app's pixel on a Cheebo page", () => {
    const html = fs.readFileSync(path.join(process.cwd(), "index.html"), "utf8");
    const script = html.match(/<script>([^<]*fbevents\.js[^<]*)<\/script>/)?.[1];
    assert.ok(script);
    const started = (cheebo: boolean) => {
      const page = vm.createContext({
        __ZNW_BOOT: { cheebo },
        document: {
          createElement: () => ({}),
          getElementsByTagName: () => [{ parentNode: { insertBefore() {} } }],
        },
      }) as { window?: unknown; fbq?: { queue: ArrayLike<string>[] } };
      page.window = page;
      vm.runInContext(script, page);
      assert.ok(page.fbq, "Meta's script is loaded either way");
      return Array.from(page.fbq.queue, (call) => call[1]);
    };
    assert.deepEqual(started(false), ["1223829379897212", "661930529945825"]);
    assert.deepEqual(started(true), []);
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
