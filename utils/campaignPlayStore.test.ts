import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { triggerCampaignFbRedirect } from "./campaignFbRedirect.ts";
import { campaignPlayStoreUrl } from "./campaignPlayStore.ts";

const globals = globalThis as Record<string, unknown>;

afterEach(() => {
  delete globals.window;
});

describe("campaignPlayStoreUrl", () => {
  it("puts the aclid in the Play Store referrer for Biffle", () => {
    const url = new URL(campaignPlayStoreUrl("BIFFLE1234", "testclick1"));
    assert.equal(url.searchParams.get("id"), "ai.biffle");
    assert.equal(url.searchParams.get("referrer"), "testclick1");
  });

  it("uses the Zintle listing and drops an unresolved macro", () => {
    const url = new URL(campaignPlayStoreUrl("ZINTEL1234", "{ACLID}"));
    assert.equal(url.searchParams.get("id"), "ai.zintle");
    assert.equal(url.searchParams.get("referrer"), null);
  });

  it("uses Cheebo's own listing on a page opened from Cheebo", () => {
    globals.window = { location: { search: "?app_id=cheebo" } };
    const url = new URL(campaignPlayStoreUrl("BIFFLE1234", "testclick1"));
    assert.equal(url.searchParams.get("id"), "ai.cheebo");
    assert.equal(url.searchParams.get("referrer"), "testclick1");
  });
});

describe("triggerCampaignFbRedirect", () => {
  function destination(organisationId: string, appId: string) {
    let address = "";
    const go = (to: string) => {
      address = to;
    };
    globals.window = { location: { search: `?app_id=${appId}`, assign: go } };
    triggerCampaignFbRedirect({ organisationId, navigate: go });
    return address;
  }

  it("sends each app's buyers to that app", () => {
    assert.equal(destination("BIFFLE1234", "biffle"), "https://biffle.ai/fbredirect");
    assert.equal(
      destination("BIFFLE1234", "cheebo"),
      "https://play.google.com/store/apps/details?id=ai.cheebo",
    );
    assert.equal(destination("ZINTEL1234", "zintle"), "/fb-redirect");
  });
});
