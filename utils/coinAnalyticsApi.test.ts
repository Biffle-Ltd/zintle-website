import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { sendUserCenterAnalyticsEvent } from "./coinAnalyticsApi.ts";

describe("events to our own analytics", () => {
  const globals = globalThis as Record<string, unknown>;
  const realFetch = globalThis.fetch;

  afterEach(() => {
    globalThis.fetch = realFetch;
    delete globals.window;
  });

  it("name their app in user_properties", () => {
    const sent: unknown[] = [];
    globalThis.fetch = async (_url, init) => {
      const body = JSON.parse(String(init?.body));
      sent.push([body.organisation_id, body.user_properties]);
      return new Response();
    };
    const apps = [
      ["biffle", "BIFFLE1234"],
      ["cheebo", "BIFFLE1234"],
      ["zintle", "ZINTEL1234"],
    ];
    for (const [appId, organisation_id] of apps) {
      globals.window = { location: { search: `?app_id=${appId}` } };
      sendUserCenterAnalyticsEvent(
        {
          token: "TOKEN.A",
          organisation_id,
          user_id: 7,
          phone_number: "9999900000",
          email: "a@b.test",
          deviceInfo: {
            platform: "android",
            os_version: "14",
            device_model: "m",
            device_id: "d",
            device_name: "n",
          },
          appInfo: { app_version: "1", app_build: "1", firebase_instance_id: "f" },
        },
        "coin_store_viewed",
        {},
      );
    }
    assert.deepEqual(
      sent,
      apps.map(([app_id, organisation_id]) => [
        organisation_id,
        { region: "IN", phone_number: "9999900000", email: "a@b.test", app_id },
      ]),
    );
  });
});
