// Server-side plan catalog. Prices must match webapp/src/lib/dummy-data.ts.
// Prices are USD per month; yearly plans are billed once a year at price * 12.

export type PlanId = "free" | "starter" | "pro" | "agency";
export type PaidPlanId = Exclude<PlanId, "free">;
export type BillingInterval = "monthly" | "yearly";

export const PAID_PLANS: Record<
  PaidPlanId,
  { name: string; monthly: number; yearly: number }
> = {
  starter: { name: "Starter", monthly: 29, yearly: 24 },
  pro: { name: "Pro", monthly: 79, yearly: 66 },
  agency: { name: "Agency", monthly: 249, yearly: 207 },
};

export const isPaidPlanId = (v: unknown): v is PaidPlanId =>
  typeof v === "string" && v in PAID_PLANS;
export const isInterval = (v: unknown): v is BillingInterval =>
  v === "monthly" || v === "yearly";

/** Amount PayPal charges per billing cycle. */
export const cyclePrice = (planId: PaidPlanId, interval: BillingInterval) =>
  interval === "monthly"
    ? PAID_PLANS[planId].monthly
    : PAID_PLANS[planId].yearly * 12;

/** Key used in data/paypal-plans.json, e.g. "pro:yearly". */
export type PlanKey = `${PaidPlanId}:${BillingInterval}`;
