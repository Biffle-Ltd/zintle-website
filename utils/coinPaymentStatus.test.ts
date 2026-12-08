import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  coinPaymentFailureReason,
  normalizeCoinPaymentStatus,
  shouldKeepPollingCoinPayment,
} from "./coinPaymentStatus.ts";

describe("normalizeCoinPaymentStatus", () => {
  it("trims and uppercases a gateway status", () => {
    assert.equal(normalizeCoinPaymentStatus(" failed "), "FAILED");
    assert.equal(normalizeCoinPaymentStatus("success"), "SUCCESS");
    assert.equal(normalizeCoinPaymentStatus(" CANCELLED "), "CANCELLED");
  });

  it("treats blank and non-strings as absent", () => {
    assert.equal(normalizeCoinPaymentStatus("   "), undefined);
    assert.equal(normalizeCoinPaymentStatus(undefined), undefined);
    assert.equal(normalizeCoinPaymentStatus(null), undefined);
    assert.equal(normalizeCoinPaymentStatus(0), undefined);
  });
});

describe("shouldKeepPollingCoinPayment", () => {
  it("retries pending, initiated, and a missing status", () => {
    assert.equal(shouldKeepPollingCoinPayment("pending"), true);
    assert.equal(shouldKeepPollingCoinPayment(" INITIATED "), true);
    assert.equal(shouldKeepPollingCoinPayment(undefined), true);
    assert.equal(shouldKeepPollingCoinPayment(""), true);
  });

  it("stops on a terminal status", () => {
    assert.equal(shouldKeepPollingCoinPayment("FAILED"), false);
    assert.equal(shouldKeepPollingCoinPayment(" success "), false);
    assert.equal(shouldKeepPollingCoinPayment("CANCELLED"), false);
  });
});

describe("coinPaymentFailureReason", () => {
  it("keeps an empty string and falls through a non-string", () => {
    assert.equal(coinPaymentFailureReason("", "declined"), "");
    assert.equal(coinPaymentFailureReason(12, "declined"), "declined");
    assert.equal(coinPaymentFailureReason(null, undefined), "");
  });
});
