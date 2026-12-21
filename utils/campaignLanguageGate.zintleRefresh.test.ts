import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const gateSource = readFileSync(
  join(dirname(fileURLToPath(import.meta.url)), "campaignLanguageGate.ts"),
  "utf8",
);

describe("Zintle campaign login plan refresh", () => {
  it("re-fetches the trial plan with the JWT before checkout", () => {
    const fnStart = gateSource.indexOf(
      "export async function navigateAfterCampaignLoginGate",
    );
    assert.notEqual(fnStart, -1);
    const start = gateSource.indexOf(
      "if (!isBiffleCampaignLanguageFlow(opts.organisationId))",
      fnStart,
    );
    assert.notEqual(start, -1);
    const zintleBranch = gateSource.slice(start, start + 700);
    assert.match(zintleBranch, /refreshCampaignCheckoutPlanPath/);
    assert.match(zintleBranch, /token: opts\.token/);
    assert.match(zintleBranch, /campaignLandingFromCheckoutPath/);
    assert.doesNotMatch(
      zintleBranch,
      /catch \(refreshErr\) \{[\s\S]*opts\.navigate\(opts\.checkoutPath\)/,
    );
  });
});
