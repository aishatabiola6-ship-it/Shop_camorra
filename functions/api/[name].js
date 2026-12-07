/*
 * Cloudflare Pages: serves /api/<name> using the same handlers as Netlify (netlify/functions/*.mjs).
 * Settings (secret keys) come from Cloudflare → Settings → Variables and Secrets.
 */
import { setEnv } from "../../netlify/lib/shared.mjs";
import admin from "../../netlify/functions/admin.mjs";
import products from "../../netlify/functions/products.mjs";
import submitOrder from "../../netlify/functions/submit-order.mjs";
import authEmail from "../../netlify/functions/auth-email.mjs";
import flutterwaveWebhook from "../../netlify/functions/flutterwave-webhook.mjs";
import checkSetup from "../../netlify/functions/check-setup.mjs";
import orderStart from "../../netlify/functions/order-start.mjs";
import bachsCheckout from "../../netlify/functions/bachs-checkout.mjs";
import bachsVerify from "../../netlify/functions/bachs-verify.mjs";
import bachsWebhook from "../../netlify/functions/bachs-webhook.mjs";

const HANDLERS = {
  "admin": admin,
  "products": products,
  "submit-order": submitOrder,
  "auth-email": authEmail,
  "flutterwave-webhook": flutterwaveWebhook,
  "check-setup": checkSetup,
  "order-start": orderStart,
  "bachs-checkout": bachsCheckout,
  "bachs-verify": bachsVerify,
  "bachs-webhook": bachsWebhook
};

export async function onRequest(context) {
  const handler = HANDLERS[context.params.name];
  if (!handler) return new Response("Not found", { status: 404 });
  setEnv(context.env);
  try {
    return await handler(context.request);
  } catch (e) {
    console.error("[api]", context.params.name, e && e.stack || e);
    return new Response(JSON.stringify({ ok: false, error: "server_error" }), { status: 500, headers: { "content-type": "application/json" } });
  }
}
