import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  parseSkipTrialQueryParam,
  zintleCoinStoreSkipTrial,
} from "./skipTrialQuery.ts";

describe("parseSkipTrialQueryParam", () => {
  it("treats 1 and true as skip, and 0/false/absent as the current flow", () => {
    assert.equal(parseSkipTrialQueryParam("1"), true);
    assert.equal(parseSkipTrialQueryParam("true"), true);
    assert.equal(parseSkipTrialQueryParam("0"), false);
    assert.equal(parseSkipTrialQueryParam("false"), false);
    assert.equal(parseSkipTrialQueryParam(""), false);
    assert.equal(parseSkipTrialQueryParam(null), false);
    assert.equal(parseSkipTrialQueryParam("yes"), false);
  });
});

describe("zintleCoinStoreSkipTrial", () => {
  it("skips the Zintle trial only when skip_trial is true", () => {
    assert.equal(
      zintleCoinStoreSkipTrial(
        "ZINTEL1234",
        "?id=token&organisation_id=ZINTEL1234&quick_recharge=true&is_member=false&skip_trial=1",
      ),
      true,
    );
    assert.equal(
      zintleCoinStoreSkipTrial(
        "ZINTEL1234",
        "?organisation_id=ZINTEL1234&skip_trial=0",
      ),
      false,
    );
    assert.equal(
      zintleCoinStoreSkipTrial("ZINTEL1234", "?organisation_id=ZINTEL1234"),
      false,
    );
  });

  it("ignores skip_trial on the Biffle coin store", () => {
    assert.equal(
      zintleCoinStoreSkipTrial(
        "BIFFLE1234",
        "?organisation_id=BIFFLE1234&skip_trial=1",
      ),
      false,
    );
  });
});
