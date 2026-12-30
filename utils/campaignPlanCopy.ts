const DEFAULT_PLAN_LINE = "Enjoy unlimited or cancel anytime";

/** Product ids such as `cheebo_coin_weekly`. Seeded plans carry one as their description. */
const PRODUCT_ID = /^[a-z0-9]+(_[a-z0-9]+)+$/i;

/** Last line of the campaign offer. Never shows a product id to the customer. */
export function campaignPlanLine(description: string | null | undefined): string {
  const text = description?.trim() ?? "";
  return !text || PRODUCT_ID.test(text) ? DEFAULT_PLAN_LINE : text;
}
