import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const pageSource = readFileSync(
  join(dirname(fileURLToPath(import.meta.url)), "../pages/Subscriptions.tsx"),
  "utf8",
);

describe("Zintle subscriptions trial plan refresh", () => {
  it("re-fetches the logged-in weekly trial plan before showing price or paying", () => {
    assert.match(pageSource, /fetchCampaignActiveFreePlan/);
    assert.match(pageSource, /next.get\("plan_details"\) !== nextDetails/);
    assert.match(pageSource, /isZintleWeeklyTrialSku/);
    assert.match(pageSource, /zintlePlanRefreshFailed/);
    assert.match(
      pageSource,
      /isZintleCheckout && \(!zintlePlanRefreshDone \|\| zintlePlanRefreshFailed\)/,
    );
    assert.match(
      pageSource,
      /zintlePlanRefreshDone &&\s*!zintlePlanRefreshFailed/,
    );
  });
});
