import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  COIN_PAYMENT_FAILURE_TYPE,
  COIN_PAYMENT_INITIATED_TYPE,
  COIN_PAYMENT_SUCCESS_TYPE,
  buildCoinPurchaseFailureMessage,
  buildCoinPurchaseInitiatedMessage,
  buildCoinPurchaseSuccessMessage,
  notifyNativeCoinPurchaseFailure,
  notifyNativeCoinPurchaseInitiated,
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

const oneTimePurchase = {
  purchase_kind: "one_time" as const,
  coin_pack_id: 12,
  amount: 49,
  currency: "INR" as const,
  coin_quantity: 100,
  order_id: "order-1",
  transaction_id: "uuid-1",
  organisation_id: "ZINTEL1234",
};

const subscriptionPurchase = {
  purchase_kind: "subscription" as const,
  coin_pack_id: 8,
  amount: 99,
  currency: "INR" as const,
  coin_quantity: 200,
  order_id: "mandate-uuid",
  transaction_id: "mandate-uuid",
  organisation_id: "BIFFLE1234",
  mandate_uuid: "mandate-uuid",
  is_subscription: true as const,
};

describe("buildCoinPurchaseInitiatedMessage", () => {
  it("serializes a one-time click without order ids or subscription flags", () => {
    const message = JSON.parse(
      buildCoinPurchaseInitiatedMessage({
        purchase_kind: "one_time",
        coin_pack_id: 12,
        amount: 49,
        currency: "INR",
        coin_quantity: 100,
        organisation_id: "ZINTEL1234",
      }),
    );

    assert.equal(message.type, COIN_PAYMENT_INITIATED_TYPE);
    assert.equal(message.payload.order_id, undefined);
    assert.equal(message.payload.transaction_id, undefined);
    assert.equal(message.payload.is_subscription, undefined);
    assert.equal(message.payload.is_free_trial, undefined);
    assert.deepEqual(message.payload, {
      purchase_kind: "one_time",
      coin_pack_id: 12,
      amount: 49,
      currency: "INR",
      coin_quantity: 100,
      organisation_id: "ZINTEL1234",
    });
  });

  it("includes is_subscription for a paid plan and omits is_free_trial", () => {
    const message = JSON.parse(
      buildCoinPurchaseInitiatedMessage({
        purchase_kind: "subscription",
        coin_pack_id: 8,
        amount: 99,
        currency: "INR",
        coin_quantity: 200,
        organisation_id: "BIFFLE1234",
        is_subscription: true,
        is_free_trial: true,
      }),
    );

    assert.equal(message.payload.is_subscription, true);
    assert.equal(message.payload.is_free_trial, undefined);
    assert.equal(message.payload.order_id, undefined);
    assert.equal(message.payload.transaction_id, undefined);
  });
});

describe("buildCoinPurchaseFailureMessage", () => {
  it("matches the one-time success payload plus failure_reason", () => {
    const success = JSON.parse(buildCoinPurchaseSuccessMessage(oneTimePurchase));
    const failure = JSON.parse(
      buildCoinPurchaseFailureMessage({
        ...oneTimePurchase,
        failure_reason: "bank_declined",
      }),
    );

    assert.equal(failure.type, COIN_PAYMENT_FAILURE_TYPE);
    assert.deepEqual(failure.payload, {
      ...success.payload,
      failure_reason: "bank_declined",
    });
  });

  it("matches the subscription success payload plus failure_reason", () => {
    const success = JSON.parse(
      buildCoinPurchaseSuccessMessage(subscriptionPurchase),
    );
    const failure = JSON.parse(
      buildCoinPurchaseFailureMessage({
        ...subscriptionPurchase,
        failure_reason: "",
      }),
    );

    assert.equal(failure.type, COIN_PAYMENT_FAILURE_TYPE);
    assert.equal(failure.payload.is_free_trial, undefined);
    assert.deepEqual(failure.payload, {
      ...success.payload,
      failure_reason: "",
    });
  });

  it("replaces a non-string failure reason with an empty string", () => {
    const failure = JSON.parse(
      buildCoinPurchaseFailureMessage({
        ...oneTimePurchase,
        failure_reason: 12 as unknown as string,
      }),
    );
    assert.equal(failure.payload.failure_reason, "");
  });
});

describe("native purchase notifiers", () => {
  it("posts a paid purchase and skips free trials", () => {
    const posted: string[] = [];
    const previous = globalThis.window;
    globalThis.window = {
      ReactNativeWebView: {
        postMessage(message: string) {
          posted.push(message);
        },
      },
    } as unknown as Window & typeof globalThis;

    try {
      notifyNativeCoinPurchaseInitiated({
        purchase_kind: "one_time",
        coin_pack_id: 12,
        amount: 49,
        currency: "INR",
        coin_quantity: 100,
        organisation_id: "ZINTEL1234",
      });
      notifyNativeCoinPurchaseInitiated({
        purchase_kind: "subscription",
        coin_pack_id: 8,
        amount: 99,
        currency: "INR",
        coin_quantity: 200,
        organisation_id: "BIFFLE1234",
        is_subscription: true,
        is_free_trial: true,
      });
      notifyNativeCoinPurchaseFailure({
        ...subscriptionPurchase,
        is_free_trial: true,
        failure_reason: "INACTIVE",
      });

      notifyNativeCoinPurchaseInitiated({
        purchase_kind: "one_time",
        coin_pack_id: 12,
        amount: Number.NaN,
        currency: "INR",
        coin_quantity: 100,
        organisation_id: "ZINTEL1234",
      });
      notifyNativeCoinPurchaseFailure({
        ...oneTimePurchase,
        amount: Number.POSITIVE_INFINITY,
        failure_reason: "bank_declined",
      });

      assert.equal(posted.length, 1);
      assert.equal(JSON.parse(posted[0]).type, COIN_PAYMENT_INITIATED_TYPE);
      assert.equal(shouldNotifyNativePurchaseSuccess({ isFreeTrial: true }), false);
    } finally {
      globalThis.window = previous;
    }
  });
});
