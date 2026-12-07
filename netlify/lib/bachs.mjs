/*
 * Bachs payments (hosted checkout).
 * Settings: BACHS_SECRET_KEY (sk_sandbox_... for testing, live key later), BACHS_WEBHOOK_SECRET (whsec_...).
 * Optional: BACHS_API_BASE (defaults: sandbox key -> https://sandbox-api.bachs.io, otherwise https://api.bachs.io).
 *
 * Built from the checkout-session pattern: POST /v1/checkout-sessions -> { checkout_id, checkout_url },
 * GET /v1/checkout-sessions/{id} -> status "completed". Field names are read flexibly in case the
 * API wraps them differently; every request and error is logged so the sandbox test shows what Bachs replied.
 */
import crypto from "node:crypto";
import { env } from "./shared.mjs";

export const bachs = {
  on: () => !!env("BACHS_SECRET_KEY"),
  base() { return (env("BACHS_API_BASE") || (/^sk_sandbox/.test(env("BACHS_SECRET_KEY")) ? "https://sandbox-api.bachs.io" : "https://api.bachs.io")).replace(/\/+$/, ""); },
  async call(path, { method = "GET", body } = {}) {
    try {
      const r = await fetch(this.base() + path, {
        method,
        headers: { Authorization: "Bearer " + env("BACHS_SECRET_KEY"), "Content-Type": "application/json", Accept: "application/json" },
        body: body ? JSON.stringify(body) : undefined
      });
      const text = await r.text();
      let data = null; try { data = text ? JSON.parse(text) : null; } catch (e) { data = text; }
      if (!r.ok) console.error(`[bachs] ${method} ${path} → ${r.status} ${typeof data === "string" ? data.slice(0, 300) : JSON.stringify(data).slice(0, 500)}`);
      return { ok: r.ok, status: r.status, data };
    } catch (e) {
      console.error("[bachs] could not reach Bachs:", e && e.message);
      return { ok: false, status: 0, data: null };
    }
  },
  // Bachs may return fields at the top level or under "data"
  unwrap(d) { return d && typeof d === "object" && d.data && typeof d.data === "object" && !Array.isArray(d.data) ? { ...d.data, ...d } : d || {}; },
  idOf(d) { d = this.unwrap(d); return d.checkout_id || d.id || (d.checkout && d.checkout.id) || ""; },
  urlOf(d) { d = this.unwrap(d); return d.checkout_url || d.url || d.hosted_url || d.payment_url || ""; },
  statusOf(d) { d = this.unwrap(d); return String(d.status || d.payment_status || (d.payment && d.payment.status) || "").toLowerCase(); },
  isPaid(d) { return ["completed", "complete", "paid", "succeeded", "successful", "success"].includes(this.statusOf(d)); },
  amountOf(d) {
    d = this.unwrap(d);
    const v = (d.pricing && d.pricing.amount) ?? d.amount_paid ?? d.amount_total ?? d.amount ?? (d.payment && d.payment.amount);
    return v == null ? null : Number(String(v).replace(/[^\d.]/g, ""));
  },
  currencyOf(d) { d = this.unwrap(d); return String((d.pricing && d.pricing.currency) || d.currency || "NGN").toUpperCase(); },

  createSession({ orderNo, amount, email, name, successUrl, cancelUrl }) {
    return this.call("/v1/checkout-sessions", {
      method: "POST",
      body: {
        pricing: { currency: "NGN", amount: Number(amount).toFixed(2) },
        customer: { email, ...(name ? { name } : {}) },
        success_url: successUrl,
        cancel_url: cancelUrl,
        reference: orderNo,
        description: "Preshy Emporium order " + orderNo,
        metadata: { order_no: orderNo }
      }
    });
  },
  getSession(id) { return this.call("/v1/checkout-sessions/" + encodeURIComponent(id)); },

  /** "Bachs-Signature: t=<unix>,v1=<hex hmac of `${t}.${body}`>" with BACHS_WEBHOOK_SECRET. */
  verifySignature(header, raw) {
    const secret = env("BACHS_WEBHOOK_SECRET");
    if (!secret) return "BACHS_WEBHOOK_SECRET is not set";
    if (!header) return "no Bachs-Signature header";
    const parts = Object.fromEntries(String(header).split(",").map((kv) => { const i = kv.indexOf("="); return [kv.slice(0, i).trim(), kv.slice(i + 1).trim()]; }));
    const t = parts.t, sig = parts.v1 || parts.signature;
    if (!t || !sig) return "signature header not understood";
    if (Math.abs(Date.now() / 1000 - Number(t)) > 600) return "signature too old";
    const expected = crypto.createHmac("sha256", secret).update(`${t}.${raw}`, "utf8").digest("hex");
    const a = Buffer.from(expected), b = Buffer.from(String(sig));
    return a.length === b.length && crypto.timingSafeEqual(a, b) ? "ok" : "signature does not match BACHS_WEBHOOK_SECRET";
  }
};
