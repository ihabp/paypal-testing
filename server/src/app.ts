import { Hono } from "hono";
import billing, { webhooks } from "./routes/billing.js";

const app = new Hono();

app.get("/", (c) => c.json({ status: "ok" }));

app.route("/api/billing", billing);
app.route("/api/webhooks", webhooks);

app.onError((err, c) => {
  console.error(err);
  return c.json({ error: err.message }, 500);
});

export default app;
