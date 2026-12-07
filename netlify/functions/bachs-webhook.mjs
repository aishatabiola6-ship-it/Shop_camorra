/*
 * Bachs calls this when a payment event happens (e.g. collection.succeeded), even if the customer
 * closed the page. The signature is checked, then the payment is re-checked with Bachs before the
 * order is marked paid.  Webhook URL: https://<your-site>/api/bachs-webhook
 */
import { supa } from "../lib/shared.mjs";
import { bachs } from "../lib/bachs.mjs";
import { confirmBachsOrder } from "./bachs-verify.mjs";

export default async (req) => {
  if (req.method !== "POST") return new Response("ok");
  const raw = await req.text();
  const why = bachs.verifySignature(req.headers.get("bachs-signature"), raw);
  if (why !== "ok") { console.error("[bachs-webhook] REJECTED:", why); return new Response("unauthorized", { status: 401 }); }

  let ev = null; try { ev = JSON.parse(raw); } catch (e) { /* ignore */ }
  const obj = (ev && (ev.data && (ev.data.object || ev.data))) || {};
  const no = (obj.metadata && obj.metadata.order_no) || obj.reference || (ev && ev.metadata && ev.metadata.order_no) || "";
  let orderNo = no;
  if (!orderNo) {
    const cid = obj.checkout_id || obj.checkout_session_id || obj.id || "";
    if (cid) {
      const r = await supa.rest("orders?select=no&pay_ref=eq." + encodeURIComponent(cid));
      orderNo = r.ok && Array.isArray(r.data) && r.data[0] ? r.data[0].no : "";
    }
  }
  console.log("[bachs-webhook]", ev && (ev.type || ev.event), "order", orderNo || "(unknown)");
  if (orderNo && supa.on()) {
    const res = await confirmBachsOrder(orderNo);
    console.log("[bachs-webhook] order", orderNo, res.paid ? "paid" : "not paid", res.reason || "");
  }
  return new Response("ok");
};
