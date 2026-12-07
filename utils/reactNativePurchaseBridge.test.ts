import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  COIN_PAYMENT_SUCCESS_TYPE,
  buildCoinPurchaseSuccessMessage,
  shouldNotifyNativePurchaseSuccess,
} from "./reactNativePurchaseBridge.ts";

describe("shouldNotifyNativePurchaseSuccess", () => {
  it("skips free-trial purchases", () => {
    assert.equal(shouldNotifyNativePurchaseSuccess({ isFreeTrial: true }), false);
    assert.equal(shouldNotifyNativePurchaseSuccess({}), true);
    assert.equal(shouldNotifyNativePurchaseSuccess({ isFreeTrial: false }), true);
  });
});

describe("buildCoinPurchaseSuccessMessage", () => {
  it("serializes a one-time purchase without subscription flags", () => {
    const message = JSON.parse(
      buildCoinPurchaseSuccessMessage({
        purchase_kind: "one_time",
        coin_pack_id: 12,
        amount: 49,
        currency: "INR",
        coin_quantity: 100,
        order_id: "order-1",
        transaction_id: "uuid-1",
        organisation_id: "ZINTEL1234",
      }),
    );

    assert.equal(message.type, COIN_PAYMENT_SUCCESS_TYPE);
    assert.deepEqual(message.payload, {
      purchase_kind: "one_time",
      coin_pack_id: 12,
      amount: 49,
      currency: "INR",
      coin_quantity: 100,
      order_id: "order-1",
      transaction_id: "uuid-1",
      organisation_id: "ZINTEL1234",
    });
  });

  it("includes mandate fields for a paid subscription", () => {
    const message = JSON.parse(
      buildCoinPurchaseSuccessMessage({
        purchase_kind: "subscription",
        coin_pack_id: 8,
        amount: 99,
        currency: "INR",
        coin_quantity: 200,
        order_id: "mandate-uuid",
        transaction_id: "mandate-uuid",
        organisation_id: "BIFFLE1234",
        mandate_uuid: "mandate-uuid",
        is_subscription: true,
      }),
    );

    assert.equal(message.payload.purchase_kind, "subscription");
    assert.equal(message.payload.is_subscription, true);
    assert.equal(message.payload.mandate_uuid, "mandate-uuid");
    assert.equal(message.payload.is_free_trial, undefined);
  });
});
