import { Hono } from "hono";
import { env, paypalConfigured } from "../env.js";
import * as paypal from "../paypal.js";
import { isInterval, isPaidPlanId, type PlanKey } from "../plans.js";
import {
  WORKSPACE_ID,
  findPlanByPayPalId,
  readPlanMap,
  readSubscription,
  writeSubscription,
  type WorkspaceSubscription,
  type SubscriptionStatus,
} from "../store.js";
import { SubscriptionStatus as PayPalSubScriptionStatus, type Subscription } from "@paypal/paypal-server-sdk";

const billing = new Hono();


function statusFromPayPal(
  status: PayPalSubScriptionStatus | undefined,
): SubscriptionStatus {
  switch (status) {
    case PayPalSubScriptionStatus.Active:
    case PayPalSubScriptionStatus.Approved:
      return "active";
    case PayPalSubScriptionStatus.Suspended:
      return "suspended";
    default:
      return "cancelled";
  }
}

/** Copies PayPal's view of the subscription onto the workspace record. */
async function applyPayPal(
  sub: WorkspaceSubscription,
  pp: Subscription,
): Promise<WorkspaceSubscription>{
  const plan = pp.planId ? await findPlanByPayPalId(pp.planId) : null;
  return {
    ...sub,
    ...(plan ?? {}),
    status: statusFromPayPal(pp.status),
    paypal: {
      subscriptionId: pp.id!,
      status: pp.status ?? "UNKNOWN",
      payerEmail: pp.subscriber?.emailAddress,
      nextBillingTime: pp.billingInfo?.nextBillingTime,
    },
  };
}

/** Re-reads the current subscription from PayPal so state is right even without webhooks. */
async function syncFromPayPal(): Promise<WorkspaceSubscription> {
  const sub = await readSubscription();
  if (!paypalConfigured || !sub.paypal) return sub;
  const next = await applyPayPal(
    sub,
    await paypal.getSubscription(sub.paypal.subscriptionId),
  );
  writeSubscription(next);
  return next;
}

billing.get("/config", async (c) => {
  const { plans } = await readPlanMap();
  return c.json({
    configured: paypalConfigured,
    clientId: env.paypal.clientId,
    // Plans that have a PayPal billing plan behind them (see `pnpm paypal:setup`).
    availablePlans: Object.keys(plans) as PlanKey[],
  });
});

billing.get("/subscription", async (c) => c.json(await syncFromPayPal()));

/**
 * Step 1 of checkout: create the subscription on PayPal's side. The PayPal
 * button calls this from `createSubscription` and opens the approval popup
 * with the returned id.
 */
billing.post("/subscription/checkout", async (c) => {
  const { planId, interval } = await c.req.json<{
    planId: unknown;
    interval: unknown;
  }>();
  if (!isPaidPlanId(planId) || !isInterval(interval))
    return c.json({ error: "Unknown plan" }, 400);

  const paypalPlanId = (await readPlanMap()).plans[`${planId}:${interval}`];
  if (!paypalPlanId)
    return c.json(
      { error: "Plan not set up in PayPal. Run `pnpm paypal:setup`." },
      409,
    );

  const pp = await paypal.createSubscription({
    planId: paypalPlanId,
    customId: WORKSPACE_ID,
  });
  return c.json({ subscriptionId: pp.id! });
});

/**
 * Step 2 of checkout: the buyer approved in the popup. Never trust the
 * client: fetch the subscription from PayPal and check it belongs to us.
 * When switching plans, the old PayPal subscription is cancelled afterwards.
 */
billing.post("/subscription/confirm", async (c) => {
  const { subscriptionId } = await c.req.json<{ subscriptionId: unknown }>();
  if (typeof subscriptionId !== "string")
    return c.json({ error: "subscriptionId required" }, 400);

  const pp = await paypal.getSubscription(subscriptionId);
  if (pp.customId !== WORKSPACE_ID)
    return c.json({ error: "Subscription belongs to another workspace" }, 403);
  if (!pp.planId || !findPlanByPayPalId(pp.planId))
    return c.json({ error: "Unknown PayPal plan" }, 400);
  if (pp.status !== PayPalSubScriptionStatus.Active && pp.status !== PayPalSubScriptionStatus.Approved) {
    return c.json({ error: `Subscription is ${pp.status}, not active` }, 409);
  }

  const current = await readSubscription();
  const old = current.paypal;
  const next = await applyPayPal(current, pp);

  if (old && old.subscriptionId !== pp.id) {
    next.previousSubscriptionIds = [
      ...current.previousSubscriptionIds,
      old.subscriptionId,
    ];
    if (old.status === "ACTIVE" || old.status === "SUSPENDED") {
      await paypal.cancelSubscription(
        old.subscriptionId,
        `Switched to ${next.planId} (${next.interval})`,
      );
    }
  }

  writeSubscription(next);
  return c.json(next);
});

/** Cancels the PayPal subscription. With `moveToFree`, the workspace drops to the Free plan. */
billing.post("/subscription/cancel", async (c) => {
  const { moveToFree } = await c.req
    .json<{ moveToFree?: boolean }>()
    .catch(() => ({ moveToFree: false }));
  const current = await syncFromPayPal();

  if (
    current.paypal &&
    (current.paypal.status === "ACTIVE" ||
      current.paypal.status === "SUSPENDED")
  ) {
    await paypal.cancelSubscription(
      current.paypal.subscriptionId,
      moveToFree ? "Downgraded to Free" : "Cancelled by customer",
    );
  }

  const next: WorkspaceSubscription = moveToFree
    ? {
        ...current,
        planId: "free",
        interval: "monthly",
        status: "active",
        paypal: null,
        previousSubscriptionIds: current.paypal
          ? [...current.previousSubscriptionIds, current.paypal.subscriptionId]
          : current.previousSubscriptionIds,
      }
    : {
        ...current,
        status: "cancelled",
        paypal: current.paypal && { ...current.paypal, status: "CANCELLED" },
      };

  writeSubscription(next);
  return c.json(next);
});

/** Billing history: PayPal transactions across the current and earlier subscriptions. */
billing.get("/invoices", async (c) => {
  if (!paypalConfigured) return c.json([]);
  const sub = await readSubscription();
  const ids = [
    ...sub.previousSubscriptionIds,
    ...(sub.paypal ? [sub.paypal.subscriptionId] : []),
  ];
  const since = new Date(Date.now() - 365 * 24 * 60 * 60 * 1000);

  const perSubscription = await Promise.all(
    ids.map(async (id) => {
      const plan = await paypal
        .getSubscription(id)
        .then((s) => (s.planId ? findPlanByPayPalId(s.planId) : null));
      const txs = await paypal.listTransactions(id, since);
      return txs.map((t) => ({
        id: t.id,
        subscriptionId: id,
        date: t.time,
        description: plan
          ? `${plan.planId} plan · ${plan.interval}`
          : "Subscription payment",
        amount: Number(t.amountWithBreakdown.grossAmount.value),
        currency: t.amountWithBreakdown.grossAmount.currencyCode,
        status: t.status ?? "PENDING",
      }));
    }),
  );

  return c.json(
    perSubscription.flat().sort((a, b) => b.date.localeCompare(a.date)),
  );
});

export default billing;

// --- Webhooks --------------------------------------------------------------

export const webhooks = new Hono();

type WebhookEvent = {
  id: string;
  event_type: string;
  resource: { id?: string; billing_agreement_id?: string };
};

/**
 * PayPal webhook receiver. Needs a public URL (e.g. an ngrok tunnel) and
 * PAYPAL_WEBHOOK_ID. The payload is only used to learn *which* subscription
 * changed; its current state is then re-read from PayPal.
 */
webhooks.post("/paypal", async (c) => {
  if (!env.paypal.webhookId)
    return c.json({ error: "PAYPAL_WEBHOOK_ID not set" }, 503);

  const event = await c.req.json<WebhookEvent>();
  if (!(await paypal.verifyWebhookSignature(c.req.raw.headers, event))) {
    return c.json({ error: "Invalid signature" }, 400);
  }

  console.log(`[paypal webhook] ${event.event_type} ${event.id}`);

  // BILLING.SUBSCRIPTION.* events carry the subscription; PAYMENT.SALE.* carry it as billing_agreement_id.
  const subscriptionId = event.event_type.startsWith("BILLING.SUBSCRIPTION.")
    ? event.resource.id
    : event.resource.billing_agreement_id;

  const current = await readSubscription();
  if (subscriptionId && current.paypal?.subscriptionId === subscriptionId) {
    writeSubscription(
      await applyPayPal(current, await paypal.getSubscription(subscriptionId)),
    );
  }

  return c.json({ received: true });
});
