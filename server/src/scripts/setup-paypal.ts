// helper to create product catalog on paypal.
// run with
// `npm run paypal:setup`
//          OR
// `pnpm paypal:setup`

import { env, paypalConfigured } from "../env.js";
import { createPlan, createProduct } from "../paypal.js";
import {
  PAID_PLANS,
  cyclePrice,
  type BillingInterval,
  type PaidPlanId,
  type PlanKey,
} from "../plans.js";
import { readPlanMap, writePlanMap } from "../store.js";



async function main() {
  if (!paypalConfigured) {
    console.error(
      "Set PAYPAL_CLIENT_ID and PAYPAL_CLIENT_SECRET in server/.env first.",
    );
    process.exit(1);
  }
  
  console.log(`Using ${env.paypal.apiBase}`);
  const map = await readPlanMap();
  
  if (!map.productId) {
    const product = await createProduct(
      "SML",
      "Social listening for brands (PayPal subscriptions PoC)",
    );
    map.productId = product.id;
    writePlanMap(map);
    console.log(`Created product ${product.id}`);
  }

  for (const planId of Object.keys(PAID_PLANS) as PaidPlanId[]) {
    for (const interval of ["monthly", "yearly"] as BillingInterval[]) {
      const key: PlanKey = `${planId}:${interval}`;
      if (map.plans[key]) {
        console.log(`${key} -> ${map.plans[key]} (exists)`);
        continue;
      }
      const plan = await createPlan({
        productId: map.productId,
        name: `Hearsay ${PAID_PLANS[planId].name} (${interval})`,
        description: `${PAID_PLANS[planId].name} plan, billed ${interval}`,
        intervalUnit: interval === "monthly" ? "MONTH" : "YEAR",
        price: cyclePrice(planId, interval),
      });
      map.plans[key] = plan.id!;
      writePlanMap(map);
      console.log(`${key} -> ${plan.id} (created)`);
    }
  } 
}

main()
  .then(() => console.log("Done. Plan ids saved to server/data/paypal-plans.json"))
  .catch(console.error);
