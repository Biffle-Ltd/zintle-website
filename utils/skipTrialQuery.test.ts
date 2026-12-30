import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";
import {
  coinStorePathAfterPayment,
  parseSkipTrialQueryParam,
  rememberZintleSkipTrial,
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

describe("coinStorePathAfterPayment", () => {
  const original = Object.getOwnPropertyDescriptor(
    globalThis,
    "sessionStorage",
  );
  const useStorage = (value: unknown) =>
    Object.defineProperty(globalThis, "sessionStorage", {
      value,
      configurable: true,
      writable: true,
    });

  beforeEach(() => {
    const data = new Map<string, string>();
    useStorage({
      getItem: (key: string) => data.get(key) ?? null,
      setItem: (key: string, value: string) => void data.set(key, value),
      removeItem: (key: string) => void data.delete(key),
    });
  });
  afterEach(() => {
    if (original) Object.defineProperty(globalThis, "sessionStorage", original);
    else Reflect.deleteProperty(globalThis, "sessionStorage");
  });

  it("keeps skip_trial when the store was opened with it", () => {
    rememberZintleSkipTrial("ZINTEL1234", true);
    assert.equal(
      coinStorePathAfterPayment("ZINTEL1234"),
      "/coins?skip_trial=1",
    );
  });

  it("keeps the current path when the flag was off or never sent", () => {
    assert.equal(coinStorePathAfterPayment("ZINTEL1234"), "/coins");
    rememberZintleSkipTrial("ZINTEL1234", true);
    rememberZintleSkipTrial("ZINTEL1234", false);
    assert.equal(coinStorePathAfterPayment("ZINTEL1234"), "/coins");
  });

  it("never adds the flag for Biffle, and Biffle does not clear it", () => {
    rememberZintleSkipTrial("BIFFLE1234", true);
    assert.equal(coinStorePathAfterPayment("ZINTEL1234"), "/coins");
    rememberZintleSkipTrial("ZINTEL1234", true);
    rememberZintleSkipTrial("BIFFLE1234", false);
    assert.equal(
      coinStorePathAfterPayment("BIFFLE1234"),
      "/coins?organisation_id=BIFFLE1234",
    );
    assert.equal(
      coinStorePathAfterPayment("ZINTEL1234"),
      "/coins?skip_trial=1",
    );
  });

  it("still returns to the store when storage is blocked", () => {
    const blocked = () => {
      throw new Error("blocked");
    };
    useStorage({ getItem: blocked, setItem: blocked, removeItem: blocked });
    rememberZintleSkipTrial("ZINTEL1234", true);
    assert.equal(coinStorePathAfterPayment("ZINTEL1234"), "/coins");
  });
});
