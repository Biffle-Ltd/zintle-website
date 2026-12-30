import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { triggerCampaignFbRedirect } from "./campaignFbRedirect.ts";
import { campaignPlanLine } from "./campaignPlanCopy.ts";

describe("campaignPlanLine", () => {
  it("keeps written copy and hides a product id", () => {
    const copy = "Avail 3 days of free access to all of our premium services.";
    assert.equal(campaignPlanLine(` ${copy} `), copy);
    const fallback = "Enjoy unlimited or cancel anytime";
    assert.equal(campaignPlanLine("cheebo_coin_weekly"), fallback);
    assert.equal(campaignPlanLine(""), fallback);
    assert.equal(campaignPlanLine(undefined), fallback);
    assert.equal(campaignPlanLine("Unlimited"), "Unlimited");
  });
});

describe("where a paid campaign customer goes", () => {
  const globals = globalThis as unknown as { window?: unknown };
  afterEach(() => {
    delete globals.window;
  });

  const destination = (organisationId: string, search: string) => {
    const went: string[] = [];
    globals.window = {
      location: { search, assign: (url: string) => went.push(url) },
    };
    triggerCampaignFbRedirect({
      organisationId,
      navigate: (to) => went.push(to),
    });
    return went;
  };

  it("sends each app's customer to that app", () => {
    assert.deepEqual(destination("BIFFLE1234", "?app_id=biffle"), [
      "https://biffle.ai/fbredirect",
    ]);
    assert.deepEqual(destination("BIFFLE1234", "?app_id=cheebo"), [
      "https://play.google.com/store/apps/details?id=ai.cheebo",
    ]);
    assert.deepEqual(destination("ZINTEL1234", ""), ["/fb-redirect"]);
  });
});
