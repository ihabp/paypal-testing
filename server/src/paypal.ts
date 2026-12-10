import { randomUUID } from "node:crypto";
import {
  ApplicationContextUserAction,
  Client,
  Environment,
  ExperienceContextShippingPreference,
  IntervalUnit,
  LogLevel,
  PlanRequestStatus,
  SetupFeeFailureAction,
  SubscriptionsController,
  TenureType,
  type OAuthToken,
  type Subscription,
} from "@paypal/paypal-server-sdk";
import { env } from "./env.js";


const client = new Client({
  clientCredentialsAuthCredentials: {
    oAuthClientId: env.paypal.clientId,
    oAuthClientSecret: env.paypal.clientSecret,
  },
  environment: env.paypal.live ? Environment.Production : Environment.Sandbox,
  timeout: 0,
  logging: {
    logLevel: LogLevel.Warn,
    logRequest: { logBody: false },
    logResponse: { logHeaders: false },
  },
});

const subscriptions = new SubscriptionsController(client);


export async function createPlan(args: {
  productId: string;
  name: string;
  description: string;
  intervalUnit: "MONTH" | "YEAR";
  price: number;
}) {
  const { result } = await subscriptions.createBillingPlan({
    paypalRequestId: randomUUID(),
    prefer: "return=representation",
    body: {
      productId: args.productId,
      name: args.name,
      description: args.description,
      status: PlanRequestStatus.Active,
      billingCycles: [
        {
          frequency: {
            intervalUnit:
              args.intervalUnit === "MONTH"
                ? IntervalUnit.Month
                : IntervalUnit.Year,
            intervalCount: 1,
          },
          tenureType: TenureType.Regular,
          sequence: 1,
          totalCycles: 0,
          pricingScheme: {
            fixedPrice: { value: args.price.toFixed(2), currencyCode: "USD" },
          },
        },
      ],
      paymentPreferences: {
        autoBillOutstanding: true,
        setupFeeFailureAction: SetupFeeFailureAction.Continue,
        paymentFailureThreshold: 3,
      },
    },
  });
  return result;
}


export async function createSubscription(args: {
  planId: string;
  customId: string;
}) {
  const { result } = await subscriptions.createSubscription({
    paypalRequestId: randomUUID(),
    prefer: "return=representation",
    body: {
      planId: args.planId,
      customId: args.customId,
      applicationContext: {
        brandName: "SML",
        shippingPreference: ExperienceContextShippingPreference.NoShipping,
        userAction: ApplicationContextUserAction.SubscribeNow,
        returnUrl: `${env.webappUrl}/billing`,
        cancelUrl: `${env.webappUrl}/billing`,
      },
    },
  });
  return result;
}

export async function getSubscription(id: string): Promise<Subscription> {
  const { result } = await subscriptions.getSubscription({ id });
  return result;
}

export async function cancelSubscription(id: string, reason: string) {
  await subscriptions.cancelSubscription({ id, body: { reason } });
}

export async function listTransactions(id: string, since: Date) {
  const { result } = await subscriptions.listSubscriptionTransactions({
    id,
    startTime: since.toISOString(),
    endTime: new Date().toISOString(),
  });
  return result.transactions ?? [];
}


export class PayPalError extends Error {
  constructor(
    public status: number,
    public body: unknown,
  ) {
    super(`PayPal request failed with ${status}`);
  }
}

let token: OAuthToken | undefined;

async function accessToken() {
  const auth = client.clientCredentialsAuthManager;
  if (!auth.isValid(token) || auth.isExpired(token))
    token = await auth.fetchToken();
  return token.accessToken;
}

async function rest<T>(path: string, body: unknown): Promise<T> {
  const res = await fetch(`${env.paypal.apiBase}${path}`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${await accessToken()}`,
      "Content-Type": "application/json",
      "PayPal-Request-Id": randomUUID(),
    },
    body: JSON.stringify(body),
  });
  const json = await res.json().catch(() => null);
  if (!res.ok) throw new PayPalError(res.status, json);
  return json as T;
}

export const createProduct = (name: string, description: string) =>
  rest<{ id: string }>("/v1/catalogs/products", {
    name,
    description,
    type: "SERVICE",
    category: "SOFTWARE",
  });

export async function verifyWebhookSignature(
  headers: Headers,
  event: unknown,
): Promise<boolean> {
  const res = await rest<{ verification_status: "SUCCESS" | "FAILURE" }>(
    "/v1/notifications/verify-webhook-signature",
    {
      auth_algo: headers.get("paypal-auth-algo"),
      cert_url: headers.get("paypal-cert-url"),
      transmission_id: headers.get("paypal-transmission-id"),
      transmission_sig: headers.get("paypal-transmission-sig"),
      transmission_time: headers.get("paypal-transmission-time"),
      webhook_id: env.paypal.webhookId,
      webhook_event: event,
    },
  );
  return res.verification_status === "SUCCESS";
}
