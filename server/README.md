```
pnpm install
pnpm dev        # http://localhost:3001
```

## PayPal sandbox setup

Subscription calls use the official [PayPal server SDK](https://github.com/paypal/PayPal-TypeScript-Server-SDK)
(`@paypal/paypal-server-sdk`). Creating the catalog product and verifying webhooks aren't in the SDK,
so `src/paypal.ts` makes those two REST calls directly. Set `PAYPAL_ENV=live` to use production.

1. Create a sandbox REST app at https://developer.paypal.com/dashboard/applications/sandbox.
2. Copy `.env.example` to `.env` and fill in `PAYPAL_CLIENT_ID` and `PAYPAL_CLIENT_SECRET`.
3. `pnpm paypal:setup` creates the catalog product and the six billing plans
   (Starter / Pro / Agency × monthly / yearly) and saves their ids to `data/paypal-plans.json`.
4. Run the webapp (`pnpm dev` in `../webapp`) and subscribe from Billing with a
   sandbox _personal_ account (Dashboard → Testing Tools → Sandbox Accounts).

State is kept in `data/subscription.json` (one workspace). Delete it to start over.

### Optional: webhooks

The server re-reads the subscription from PayPal whenever Billing loads, so
webhooks aren't required. To try them, expose the server publicly (for example
`ngrok http 3001`), register `https://<tunnel>/api/webhooks/paypal` in the
PayPal app with the `BILLING.SUBSCRIPTION.*` and `PAYMENT.SALE.*` events, and
put the webhook id in `PAYPAL_WEBHOOK_ID`.

## API

| Route                                     | What it does                                                                        |
| ----------------------------------------- | ----------------------------------------------------------------------------------- |
| `GET /api/billing/config`                 | PayPal client id and which plans exist in PayPal                                    |
| `GET /api/billing/subscription`           | Workspace subscription, synced from PayPal                                          |
| `POST /api/billing/subscription/checkout` | `{ planId, interval }` → creates a PayPal subscription, returns its id              |
| `POST /api/billing/subscription/confirm`  | `{ subscriptionId }` → verifies the approved subscription, cancels the previous one |
| `POST /api/billing/subscription/cancel`   | `{ moveToFree? }` → cancels in PayPal                                               |
| `GET /api/billing/invoices`               | PayPal transactions for current and past subscriptions                              |
| `POST /api/webhooks/paypal`               | Verified PayPal webhook receiver                                                    |
