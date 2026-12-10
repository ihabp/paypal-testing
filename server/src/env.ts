// Loads server/.env (if present) before anything reads process.env.
import { serverPath } from "./paths.js";

try {
  process.loadEnvFile(serverPath(".env"));
} catch {
  // No .env file: fall back to the real environment.
}

const live = process.env.PAYPAL_ENV === "live";

export const env = {
  port: Number(process.env.PORT ?? 3001),
  paypal: {
    clientId: process.env.PAYPAL_CLIENT_ID ?? "",
    clientSecret: process.env.PAYPAL_CLIENT_SECRET ?? "",
    live,
    // Only used for the few calls the server SDK doesn't cover.
    apiBase: live
      ? "https://api-m.paypal.com"
      : "https://api-m.sandbox.paypal.com",
    webhookId: process.env.PAYPAL_WEBHOOK_ID ?? "",
  },
  webappUrl: process.env.WEBAPP_URL ?? "http://localhost:3000",
};

export const paypalConfigured = Boolean(
  env.paypal.clientId && env.paypal.clientSecret,
);
