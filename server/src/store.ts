import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { serverPath } from "./paths.js";
import type { BillingInterval, PaidPlanId, PlanId, PlanKey } from "./plans.js";


const DATA_DIR = serverPath("data");

async function readJson<T>(name: string, fallback: T): Promise<T> {
  try {
    return JSON.parse(await readFile(join(DATA_DIR, name), "utf8")) as T;
  } catch {
    return fallback;
  }
}

async function writeJson(name: string, value: unknown) {
  
  await mkdir(DATA_DIR, { recursive: true });
  await writeFile(join(DATA_DIR, name), JSON.stringify(value, null, 2));
}


export type PayPalPlanMap = {
  productId?: string;
  plans: Partial<Record<PlanKey, string>>;
};

export const readPlanMap = async () =>
  readJson<PayPalPlanMap>("paypal-plans.json", { plans: {} });
export const writePlanMap = async (map: PayPalPlanMap) =>
  writeJson("paypal-plans.json", map);

export async function findPlanByPayPalId(
  paypalPlanId: string,
): Promise<{ planId: PaidPlanId; interval: BillingInterval } | null> {
  const { plans } = await readPlanMap();
  for (const [ key, id ] of Object.entries(plans)) {
    if (id === paypalPlanId) {
      const [planId, interval] = key.split(":") as [
        PaidPlanId,
        BillingInterval,
      ];
      return { planId, interval };
    }
  }
  return null;
}

// dummy workspaceIDs
export const WORKSPACE_ID = "ws_brewly";

export type SubscriptionStatus = "active" | "suspended" | "cancelled";

export type WorkspaceSubscription = {
  planId: PlanId;
  interval: BillingInterval;
  status: SubscriptionStatus;
  paypal: {
    subscriptionId: string;
    status: string;
    payerEmail?: string;
    nextBillingTime?: string;
  } | null;
  /** keep track of earlier subs to see plan changes */
  previousSubscriptionIds: string[];
};

const DEFAULT_SUBSCRIPTION: WorkspaceSubscription = {
  planId: "free",
  interval: "monthly",
  status: "active",
  paypal: null,
  previousSubscriptionIds: [],
};

export const readSubscription = () =>
  readJson("subscription.json", DEFAULT_SUBSCRIPTION);
export const writeSubscription = (sub: WorkspaceSubscription) =>
  writeJson("subscription.json", sub);
