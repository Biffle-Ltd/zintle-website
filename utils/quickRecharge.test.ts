import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { CoinStorePack } from "../components/CoinStoreMobile";
import {
  buildRecommendablePacks,
  recommendLowestPackForOneMinute,
  resolveInCallDefaultPack,
  resolveStartSessionDefaultPack,
} from "./quickRecharge.ts";

function coin(
  partial: Pick<CoinStorePack, "id" | "coins" | "price"> &
    Partial<CoinStorePack>,
): CoinStorePack {
  return { ...partial };
}

describe("sale prices in quick recharge defaults", () => {
  it("still treats coin_100 as the ₹100 pack when the list price is higher", () => {
    const coin100 = coin({
      id: 6,
      coins: 399,
      price: 115,
      discountedPrice: 100,
      product_id: "coin_100",
    });
    const picked = resolveStartSessionDefaultPack({
      packs: [coin100],
      featuredWeeklyPlan: null,
      basicWeeklyPlan: null,
      timerPack: null,
      isMember: true,
    });
    assert.equal(picked?.id, 6);
    assert.equal(picked?.price, 115);
    assert.equal(picked?.discountedPrice, 100);

    const listPrice = resolveStartSessionDefaultPack({
      packs: [coin({ id: 4, coins: 399, price: 100, product_id: "coin_100" })],
      featuredWeeklyPlan: null,
      basicWeeklyPlan: null,
      timerPack: null,
      isMember: true,
    });
    assert.equal(listPrice?.id, 4);
  });

  it("does not treat a ₹100 list price as ₹100 after it is discounted", () => {
    const discounted = coin({
      id: 7,
      coins: 200,
      price: 100,
      discountedPrice: 80,
      product_id: "coin_80",
    });
    const picked = resolveStartSessionDefaultPack({
      packs: [discounted],
      featuredWeeklyPlan: null,
      basicWeeklyPlan: null,
      timerPack: null,
      isMember: false,
    });
    assert.equal(picked, null);
  });

  it("finds the ₹149 in-call pack by the price the user pays", () => {
    const other = coin({ id: 1, coins: 90, price: 29, discountedPrice: 9 });
    const coin149 = coin({
      id: 9,
      coins: 499,
      price: 176,
      discountedPrice: 149,
      product_id: "other",
    });
    assert.equal(resolveInCallDefaultPack([other, coin149])?.id, 9);
  });

  it("ranks a cheaper sale ahead of a lower list price", () => {
    const call = {
      walletBalance: 0,
      callPrice: 10,
      callType: "audio" as const,
    };
    const candidates = buildRecommendablePacks({
      packs: [
        coin({ id: 1, coins: 50, price: 90 }),
        coin({ id: 2, coins: 50, price: 115, discountedPrice: 80 }),
      ],
      featuredWeeklyPlan: null,
      basicWeeklyPlan: null,
      timerPack: null,
      isMember: true,
    });
    assert.equal(recommendLowestPackForOneMinute(call, candidates)?.id, 2);
  });
});
