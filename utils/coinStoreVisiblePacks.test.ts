import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { CoinStorePack, SubscriptionPlan } from "../components/CoinStoreMobile";
import {
  analyticsFlagsForStorePack,
  comparePlanPrice,
  isTrialBannerPurchase,
  enrichStorePackWithWeeklyPlan,
  getVisibleCoinStorePacks,
  getZintleQuickRechargeSheetPacks,
  getZintleVisibleStorePacks,
  samePendingPurchase,
  storeCardKey,
  storeWeeklyPlans,
  toCoinPackForAnalytics,
} from "./coinStoreVisiblePacks.ts";

function pack(
  partial: Pick<CoinStorePack, "id" | "coins" | "price"> & Partial<CoinStorePack>,
): CoinStorePack {
  return { ...partial };
}

function plan(id: number, price: number): SubscriptionPlan {
  return {
    id,
    plan_name: `Weekly ${price}`,
    price,
    plan_duration: 7,
    coin_value: price === 29 ? 90 : 399,
  };
}

const starter = pack({ id: 21, coins: 200, price: 19, name: "Starter pack" });
const value = pack({ id: 49, coins: 200, price: 39, name: "Value" });
const recommended = pack({
  id: 50,
  coins: 600,
  price: 99,
  name: "Recommended pack",
});

describe("getZintleVisibleStorePacks", () => {
  it("puts one-time packs above the weekly plans", () => {
    const rows = getZintleVisibleStorePacks({
      isMember: false,
      featuredWeeklyPlan: plan(10, 100),
      basicWeeklyPlan: plan(9, 29),
      timerPack: null,
      exclusiveDeals: [starter, value],
      topPlans: [recommended],
      freeTrialPack: pack({ id: 7, coins: 50, price: 2, name: "Trial" }),
    });
    assert.deepEqual(
      rows.map((row) => row.id),
      [7, 21, 50, 49, 9, 10],
    );
  });

  it("does not keep a coin row that uses the trial plan id", () => {
    const rows = getZintleVisibleStorePacks({
      isMember: false,
      featuredWeeklyPlan: plan(10, 100),
      basicWeeklyPlan: null,
      timerPack: null,
      exclusiveDeals: [
        pack({ id: 7, coins: 50, price: 2, name: "Starter decoy" }),
        starter,
      ],
      topPlans: [recommended],
      freeTrialPack: pack({ id: 7, coins: 50, price: 2, name: "Trial" }),
    });
    assert.deepEqual(
      rows.map((row) => row.id),
      [7, 21, 50, 10],
    );
  });

  it("hides the trial and weeklies for a member", () => {
    const rows = getZintleVisibleStorePacks({
      isMember: true,
      featuredWeeklyPlan: plan(10, 100),
      basicWeeklyPlan: plan(9, 29),
      timerPack: null,
      exclusiveDeals: [starter],
      topPlans: [recommended],
      freeTrialPack: pack({ id: 7, coins: 50, price: 2, name: "Trial" }),
    });
    assert.deepEqual(
      rows.map((row) => row.id),
      [21, 50],
    );
  });
});

describe("getZintleQuickRechargeSheetPacks", () => {
  it("keeps two one-time packs and leaves weeklies off the sheet", () => {
    const rows = getZintleQuickRechargeSheetPacks({
      isMember: false,
      timerPack: null,
      micropacks: [
        starter,
        value,
        pack({ id: 48, coins: 300, price: 49, name: "Value plus" }),
        pack({ id: 23, coins: 480, price: 79, name: "Generic" }),
        recommended,
      ],
      featuredWeeklyPlan: plan(10, 100),
      basicWeeklyPlan: plan(9, 29),
    });
    assert.deepEqual(
      rows.map((row) => row.id),
      [21, 50, 49, 48],
    );
  });

  it("keeps a cheaper weekly out of the starter slot", () => {
    const rows = getZintleQuickRechargeSheetPacks({
      isMember: false,
      timerPack: null,
      micropacks: [pack({ id: 49, coins: 200, price: 39, name: "Value" })],
      featuredWeeklyPlan: {
        ...plan(9, 29),
        plan_name: "Recommended starter weekly",
      },
      basicWeeklyPlan: null,
    });
    assert.deepEqual(
      rows.map((row) => row.id),
      [49],
    );
  });

  it("drops a coin that shares an id with a weekly", () => {
    const rows = getZintleQuickRechargeSheetPacks({
      isMember: false,
      timerPack: null,
      micropacks: [
        pack({ id: 9, coins: 200, price: 19, name: "Starter pack" }),
        recommended,
        value,
      ],
      featuredWeeklyPlan: plan(9, 29),
      basicWeeklyPlan: plan(10, 100),
    });
    assert.deepEqual(
      rows.map((row) => row.id),
      [49, 50],
    );
  });

  it("shows a repeated weekly once and hides one with no price", () => {
    const repeated = getZintleQuickRechargeSheetPacks({
      isMember: false,
      timerPack: null,
      micropacks: [starter],
      featuredWeeklyPlan: plan(9, 100),
      basicWeeklyPlan: plan(9, 29),
    });
    assert.deepEqual(
      repeated.map((row) => row.id),
      [21],
    );

    const unpriced = getZintleQuickRechargeSheetPacks({
      isMember: false,
      timerPack: null,
      micropacks: [starter],
      featuredWeeklyPlan: { ...plan(10, 100), price: Number.NaN },
      basicWeeklyPlan: plan(9, 29),
    });
    assert.deepEqual(
      unpriced.map((row) => row.id),
      [21],
    );
  });

  it("drops a coin that shares the trial plan id and still fills two one-time rows", () => {
    const rows = getZintleQuickRechargeSheetPacks({
      isMember: false,
      timerPack: null,
      micropacks: [
        pack({ id: 7, coins: 50, price: 2, name: "Starter decoy" }),
        starter,
        value,
        pack({ id: 48, coins: 300, price: 49, name: "Value plus" }),
        recommended,
      ],
      featuredWeeklyPlan: plan(10, 100),
      basicWeeklyPlan: null,
      freeTrialPlanId: 7,
    });
    assert.deepEqual(
      rows.map((row) => row.id),
      [21, 50, 49, 48],
    );
  });

  it("hides weeklies for a member", () => {
    const rows = getZintleQuickRechargeSheetPacks({
      isMember: true,
      timerPack: null,
      micropacks: [starter, recommended, value],
      featuredWeeklyPlan: plan(10, 100),
      basicWeeklyPlan: plan(9, 29),
    });
    assert.deepEqual(
      rows.map((row) => row.id),
      [21, 50, 49],
    );
  });
});

describe("catalog coins that share a plan id", () => {
  const weekly = plan(8, 100);
  const coin = pack({
    id: 8,
    coins: 90,
    price: 29,
    product_id: "coin_29",
    is_micropack: true,
  });

  it("keeps the coin pack instead of rewriting it as the weekly plan", () => {
    const enriched = enrichStorePackWithWeeklyPlan(coin, weekly, null);
    assert.equal(enriched.product_id, "coin_29");
    assert.equal(enriched.price, 29);
    assert.equal(enriched.coins, 90);
  });

  it("does not mark the coin pack as a subscription", () => {
    assert.deepEqual(analyticsFlagsForStorePack(coin, weekly, null, 8), {});
    assert.deepEqual(
      analyticsFlagsForStorePack(
        pack({ id: 8, coins: 399, price: 100 }),
        weekly,
        null,
        null,
      ),
      { is_subscription: true, is_limited_plan: true },
    );
  });

  it("lists the weekly plan and the coin pack together", () => {
    const rows = getVisibleCoinStorePacks({
      isMember: false,
      featuredWeeklyPlan: weekly,
      basicWeeklyPlan: null,
      subscriptionPlans: [weekly],
      timerPack: null,
      exclusiveDeals: [coin],
      topPlans: [],
    });
    assert.deepEqual(
      rows.map((row) => [row.id, row.product_id ?? "", row.price]),
      [
        [8, "", 100],
        [8, "coin_29", 29],
      ],
    );
  });

  it("matches the pending row by product, not only by id", () => {
    assert.equal(
      samePendingPurchase({ id: 8, productId: "coin_29", surface: "coin" }, coin, "coin"),
      true,
    );
    assert.equal(
      samePendingPurchase(
        { id: 8, productId: "coin_29", surface: "coin" },
        { id: 8 },
        "weekly",
      ),
      false,
    );
    assert.equal(
      samePendingPurchase({ id: 8, surface: "weekly" }, { id: 8 }, "weekly"),
      true,
    );
    assert.notEqual(storeCardKey("weekly", { id: 8 }), storeCardKey("coin", coin));
    assert.notEqual(
      storeCardKey("trial", { id: 16 }),
      storeCardKey("coin", { id: 16, product_id: "coin_19999" }),
    );
  });

  it("does not sell the banner plan again as a full-price weekly row", () => {
    const intro = plan(16, 29);
    const weekly = plan(8, 100);
    const rows = storeWeeklyPlans({
      isMember: false,
      featuredWeeklyPlan: weekly,
      basicWeeklyPlan: intro,
      subscriptionPlans: [weekly, intro, { ...plan(3, 0), price: 0 }],
      bannerPlanId: 16,
    });
    assert.deepEqual(
      rows.map((row) => row.id),
      [8],
    );
    const visible = getVisibleCoinStorePacks({
      isMember: false,
      featuredWeeklyPlan: weekly,
      basicWeeklyPlan: intro,
      subscriptionPlans: [weekly, intro],
      timerPack: null,
      exclusiveDeals: [coin],
      topPlans: [],
      freeTrialPack: pack({ id: 16, coins: 90, price: 9, name: "Weekly Plan" }),
    });
    assert.deepEqual(
      visible.map((row) => row.id),
      [16, 8, 8],
    );
    assert.equal(visible[2]?.product_id, "coin_29");
  });

  it("keeps a weekly tap off the trial flag when the ids match", () => {
    assert.deepEqual(
      analyticsFlagsForStorePack(
        { id: 16, purchaseSurface: "weekly" },
        plan(16, 29),
        null,
        16,
      ),
      { is_subscription: true, is_limited_plan: true },
    );
    assert.equal(
      analyticsFlagsForStorePack(
        { id: 16, purchaseSurface: "weekly" },
        plan(16, 29),
        null,
        16,
      ).is_free_trial,
      undefined,
    );
    assert.equal(
      isTrialBannerPurchase({ id: 16, purchaseSurface: "trial" }, 16),
      true,
    );
    assert.equal(
      isTrialBannerPurchase({ id: 16, purchaseSurface: "coin" }, 16),
      false,
    );
    assert.equal(
      isTrialBannerPurchase({ id: 16, purchaseSurface: "weekly" }, 16),
      false,
    );
    assert.equal(isTrialBannerPurchase({ id: 16 }, 16), true);
    assert.equal(isTrialBannerPurchase({ id: 8 }, 16), false);
  });
});

describe("toCoinPackForAnalytics", () => {
  it("reports the sale price the user pays and leaves the list price for a pack that is not on sale", () => {
    assert.equal(
      toCoinPackForAnalytics({
        id: 11,
        coins: 160,
        price: 55,
        discountedPrice: 49,
      }).price,
      49,
    );
    assert.equal(
      toCoinPackForAnalytics({ id: 10, coins: 240, price: 79, discountedPrice: 0 })
        .price,
      79,
    );
  });
});

describe("comparePlanPrice", () => {
  it("sorts a missing price after a real price", () => {
    const priced = plan(9, 29);
    const missing = { ...plan(10, 100), price: Number.NaN };
    assert.ok(comparePlanPrice(priced, missing) < 0);
    assert.ok(comparePlanPrice(missing, priced) > 0);
  });
});
