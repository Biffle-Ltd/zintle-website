import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { ApiRequestError, isApiErrorCode } from "./apiRequestError.ts";
import {
  beginCatalogFetch,
  catalogFetchIsCurrent,
  isStaleCatalogFetch,
  retireInFlightCatalogFetches,
  StaleCatalogFetch,
} from "./catalogFetchEpoch.ts";
import {
  biffleIntroVisible,
  introCardFromFreePlanInfo,
  parseFreeTrialOffer,
  resolveStoreIntroCard,
  withTrialMandatePlanId,
  withholdUnconfirmedTrial,
} from "./freeTrialOffer.ts";
import {
  highlightedPlanFirst,
  splitHighlightedWeeklyBanner,
  storeWeeklyPlans,
  weeklyBannerPresentation,
} from "./coinStoreVisiblePacks.ts";
import { parseSubscriptionPacksResponse } from "./subscriptionPacksPayload.ts";

const coinPackOffer = {
  offer_kind: "coin_pack",
  eligible: true,
  is_freetrial_allowed: false,
  plan_id: 99,
  subscription_id: "intro_weekly",
  intro_coin_pack: {
    id: 8,
    product_id: "coin_29",
    coin_value: 90,
    price: 9,
    amount: 29,
    currency_symbol: "₹",
    discount_percentage: 68.97,
  },
};

const weekly29 = {
  id: 5,
  plan_name: "coin_pack_29",
  subscription_id: "coin_pack_29",
  price: "29.00",
  coin_value: 90,
  plan_duration: 7,
  is_available: true,
};

const weekly100 = {
  id: 8,
  plan_name: "coin_pack_100",
  subscription_id: "coin_pack_100",
  price: "100.00",
  coin_value: 399,
  plan_duration: 7,
};

describe("in-app intro sequence", () => {
  it("shows the one-time pack before coin_29 is paid", () => {
    const offer = parseFreeTrialOffer(coinPackOffer);
    assert.equal(offer.offerKind, "coin_pack");
    assert.equal(offer.planId, null);
    assert.equal(offer.eligible, true);
    const card = resolveStoreIntroCard({
      isMember: false,
      offer,
      plans: [],
    });
    assert.equal(card?.kind, "coin");
    if (card?.kind !== "coin") return;
    assert.equal(card.pack.product_id, "coin_29");
    assert.equal(card.pack.id, 8);
    assert.equal(card.pack.price, 29);
    assert.equal(card.pack.discountedPrice, 9);
    assert.equal(card.pack.discountPercentage, 68.97);
    assert.deepEqual(withTrialMandatePlanId([8], true, true, offer), [8]);
  });

  it("hides the one-time pack when it is not eligible", () => {
    const offer = parseFreeTrialOffer({ ...coinPackOffer, eligible: false });
    assert.equal(
      resolveStoreIntroCard({ isMember: false, offer, plans: [] }),
      null,
    );
  });

  it("does not add coin_pack_29 before it is in the payload", () => {
    const parsed = parseSubscriptionPacksResponse({
      data: {
        plans: [weekly100],
        show_in_coinstore: true,
        show_in_quick_coinstore: true,
        highlighted_subscription_id: null,
        free_trial_offer: coinPackOffer,
      },
    });
    assert.deepEqual(
      parsed.plans.map((plan) => plan.subscription_id),
      ["coin_pack_100"],
    );
    assert.equal(parsed.highlightedSubscriptionId, null);
    assert.deepEqual(parsed.subscriptionPlanIds, [8]);
  });

  it("renders and highlights coin_pack_29 after it is paid, including beside a higher pack", () => {
    const parsed = parseSubscriptionPacksResponse({
      data: {
        plans: [weekly100, weekly29],
        show_in_coinstore: true,
        show_in_quick_coinstore: true,
        highlighted_subscription_id: "coin_pack_29",
        free_trial_offer: {
          offer_kind: "subscription",
          subscription_id: "coin_pack_29",
          intro_coin_pack: null,
          price: "29.00",
          is_freetrial_allowed: false,
          plan_id: 99,
        },
      },
    });
    assert.deepEqual(
      parsed.plans.map((plan) => plan.subscription_id),
      ["coin_pack_100", "coin_pack_29"],
    );
    assert.equal(parsed.plans[1]?.id, 5);
    assert.equal(parsed.plans[1]?.price, 29);
    assert.equal(parsed.highlightedSubscriptionId, "coin_pack_29");
    assert.deepEqual(parsed.subscriptionPlanIds, [8, 5]);
    const card = resolveStoreIntroCard({
      isMember: false,
      offer: parsed.freeTrialOffer,
      plans: parsed.plans,
    });
    assert.equal(card?.kind, "plan");
    if (card?.kind !== "plan") return;
    assert.equal(card.plan.id, 5);
    assert.equal(card.plan.subscription_id, "coin_pack_29");
    const shown = highlightedPlanFirst(
      storeWeeklyPlans({
        isMember: false,
        featuredWeeklyPlan: parsed.featuredWeeklyPlan,
        basicWeeklyPlan: parsed.basicWeeklyPlan,
        subscriptionPlans: parsed.plans,
      }),
      parsed.highlightedSubscriptionId,
    );
    assert.deepEqual(
      shown.map((plan) => plan.subscription_id),
      ["coin_pack_29", "coin_pack_100"],
    );
    const afterIntro = splitHighlightedWeeklyBanner(
      shown,
      parsed.highlightedSubscriptionId,
      false,
    );
    assert.equal(afterIntro.banner?.subscription_id, "coin_pack_29");
    assert.deepEqual(
      afterIntro.rows.map((plan) => plan.subscription_id),
      ["coin_pack_100"],
    );
    const stillOnCoin = splitHighlightedWeeklyBanner(
      shown,
      parsed.highlightedSubscriptionId,
      true,
    );
    assert.equal(stillOnCoin.banner, null);
    assert.equal(stillOnCoin.rows.length, 2);
    const nextHighlight = splitHighlightedWeeklyBanner(
      shown.filter((plan) => plan.subscription_id !== "coin_pack_29"),
      "coin_pack_100",
      false,
    );
    assert.equal(nextHighlight.banner?.subscription_id, "coin_pack_100");
    assert.deepEqual(nextHighlight.rows, []);
    const missing = splitHighlightedWeeklyBanner(shown, "coin_pack_49", false);
    assert.equal(missing.banner, null);
    assert.equal(missing.rows.length, 2);
    const padded = splitHighlightedWeeklyBanner(shown, "  coin_pack_29  ", false);
    assert.equal(padded.banner?.subscription_id, "coin_pack_29");
    const member = weeklyBannerPresentation({
      plans: shown,
      highlightedId: "coin_pack_100",
      coinBannerVisible: false,
      isMember: true,
    });
    assert.equal(member.banner?.subscription_id, "coin_pack_100");
    assert.deepEqual(member.rows, []);
    const memberStillOnCoin = weeklyBannerPresentation({
      plans: shown,
      highlightedId: "coin_pack_29",
      coinBannerVisible: true,
      isMember: true,
    });
    assert.equal(memberStillOnCoin.banner, null);
    assert.deepEqual(memberStillOnCoin.rows, []);
  });

  it("does not invent the weekly plan when the id is not in the list", () => {
    const offer = parseFreeTrialOffer({
      offer_kind: "subscription",
      subscription_id: "coin_pack_29",
      price: "29.00",
    });
    assert.equal(
      resolveStoreIntroCard({
        isMember: false,
        offer,
        plans: [
          {
            id: 8,
            plan_name: "coin_pack_100",
            subscription_id: "coin_pack_100",
            price: 100,
            plan_duration: 7,
          },
        ],
      }),
      null,
    );
  });

  it("keeps coin_pack_29 when the payload also carries another plan kind", () => {
    const parsed = parseSubscriptionPacksResponse({
      data: {
        plans: [{ ...weekly29, plan_kind: "membership" }, weekly100],
        highlighted_subscription_id: "coin_pack_29",
        free_trial_offer: {
          offer_kind: "subscription",
          subscription_id: "coin_pack_29",
        },
      },
    });
    assert.equal(parsed.plans.some((plan) => plan.subscription_id === "coin_pack_29"), true);
    assert.equal(
      parsed.plans.some((plan) => plan.subscription_id === "coin_pack_49"),
      false,
    );
  });

  it("reads the intro screen without campaign", () => {
    const before = introCardFromFreePlanInfo({
      data: {
        intro_coin_pack: coinPackOffer.intro_coin_pack,
        plans: [],
        active_free_plan: null,
      },
    });
    assert.equal(before?.kind, "coin");
    if (before?.kind === "coin") assert.equal(before.pack.discountedPrice, 9);

    const after = introCardFromFreePlanInfo({
      data: {
        intro_coin_pack: null,
        active_free_plan: "coin_pack_29",
        plans: [weekly29],
      },
    });
    assert.equal(after?.kind, "plan");
    if (after?.kind === "plan") {
      assert.equal(after.plan.subscription_id, "coin_pack_29");
      assert.equal(after.plan.id, 5);
    }
  });

  it("lets the catalog banner stand in for the same one-time pack", () => {
    const offer = parseFreeTrialOffer(coinPackOffer);
    const card = resolveStoreIntroCard({ isMember: false, offer, plans: [] });
    assert.equal(biffleIntroVisible(card, "coin_29"), false);
    assert.equal(biffleIntroVisible(card, "coin_49"), true);
  });

  it("does not sell a different plan when active_free_plan is missing from the list", () => {
    assert.equal(
      introCardFromFreePlanInfo({
        data: {
          intro_coin_pack: null,
          active_free_plan: "coin_pack_29",
          plans: [weekly100],
        },
      }),
      null,
    );
  });

  it("keeps two plans that share a numeric id and differ by subscription id", () => {
    const parsed = parseSubscriptionPacksResponse({
      data: {
        plans: [{ ...weekly100, id: 5 }, weekly29],
        highlighted_subscription_id: "coin_pack_29",
        free_trial_offer: {
          offer_kind: "subscription",
          subscription_id: "coin_pack_29",
        },
      },
    });
    assert.deepEqual(
      parsed.plans.map((plan) => plan.subscription_id).sort(),
      ["coin_pack_100", "coin_pack_29"],
    );
  });

  it("does not hide the highlighted weekly plan when its id matches the old trial", () => {
    const parsed = parseSubscriptionPacksResponse({
      data: {
        plans: [weekly29, weekly100],
        highlighted_subscription_id: "coin_pack_29",
      },
    });
    const rows = storeWeeklyPlans({
      isMember: false,
      featuredWeeklyPlan: null,
      basicWeeklyPlan: null,
      subscriptionPlans: parsed.plans,
      bannerPlanId: 5,
      keepSubscriptionId: "coin_pack_29",
    });
    assert.equal(rows.some((plan) => plan.subscription_id === "coin_pack_29"), true);
  });

  it("leaves the one-time pack on screen when a refresh fails", () => {
    const offer = parseFreeTrialOffer(coinPackOffer);
    const kept = withholdUnconfirmedTrial({
      featuredWeeklyPlan: null,
      basicWeeklyPlan: null,
      subscriptionPlanIds: [],
      showInCoinstore: true,
      showInQuickCoinstore: true,
      freeTrialOffer: offer,
    });
    assert.equal(kept.freeTrialOffer, offer);
    assert.equal(kept.showInCoinstore, true);
  });

  it("ignores a fractional pack id", () => {
    const offer = parseFreeTrialOffer({
      ...coinPackOffer,
      intro_coin_pack: { ...coinPackOffer.intro_coin_pack, id: 8.5 },
    });
    assert.equal(offer.eligible, false);
    assert.equal(offer.introCoinPack, null);
  });

  it("drops a catalog response that started before the purchase bust", () => {
    const started = beginCatalogFetch();
    retireInFlightCatalogFetches();
    assert.equal(catalogFetchIsCurrent(started), false);
    assert.equal(isStaleCatalogFetch(new StaleCatalogFetch()), true);
  });

  it("keeps the Zintle free trial when the payload also names the new offer", () => {
    const raw = {
      offer_kind: "coin_pack",
      eligible: true,
      plan_id: 8,
      subscription_id: "intro_weekly",
      trial_amount: 2,
      price: 49,
      is_freetrial_allowed: true,
      intro_coin_pack: coinPackOffer.intro_coin_pack,
    };
    const zintle = parseFreeTrialOffer(raw, { legacyOnly: true });
    assert.equal(zintle.offerKind, "legacy");
    assert.equal(zintle.planId, 8);
    assert.equal(zintle.trialAmount, 2);
    assert.equal(zintle.introCoinPack, null);
    const biffle = parseFreeTrialOffer(raw);
    assert.equal(biffle.offerKind, "coin_pack");
    assert.equal(biffle.planId, null);
  });

  it("recognises the two checkout responses", () => {
    const bought = new ApiRequestError("bought", 400, "intro_coin_pack_already_purchased");
    const early = new ApiRequestError("early", 400, "intro_coin_pack_required");
    assert.equal(isApiErrorCode(bought, "intro_coin_pack_already_purchased"), true);
    assert.equal(isApiErrorCode(early, "intro_coin_pack_required"), true);
    assert.equal(isApiErrorCode(bought, "intro_coin_pack_required"), false);
  });
});
