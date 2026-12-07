/*
 * The customer is back from the Bachs payment page. Ask Bachs whether the payment really completed
 * for the full amount; if so, mark the order paid (status Processing).
 */
import { json, clip, supa } from "../lib/shared.mjs";
import { bachs } from "../lib/bachs.mjs";

export async function confirmBachsOrder(no) {
  const r = await supa.rest("orders?select=*&no=eq." + encodeURIComponent(no));
  const o = r.ok && Array.isArray(r.data) ? r.data[0] : null;
  if (!o) return { found: false };
  if (o.payment === "paid") return { found: true, paid: true, order: o };
  if (!o.pay_ref) return { found: true, paid: false, order: o, reason: "no checkout id saved" };
  const s = await bachs.getSession(o.pay_ref);
  if (!s.ok) return { found: true, paid: false, order: o, reason: "could not reach Bachs" };
  if (!bachs.isPaid(s.data)) return { found: true, paid: false, order: o, reason: "status: " + (bachs.statusOf(s.data) || "unknown") };
  const amount = bachs.amountOf(s.data), currency = bachs.currencyOf(s.data);
  const full = currency === "NGN" && (amount == null || amount >= o.total);
  await supa.rest("orders?no=eq." + encodeURIComponent(no), {
    method: "PATCH", prefer: "return=minimal",
    body: { payment: full ? "paid" : "check", paid: amount != null ? Math.round(amount) : o.total, ...(full && o.status === "Awaiting payment" ? { status: "Processing" } : {}), updated_at: new Date().toISOString() }
  });
  return { found: true, paid: full, check: !full, order: o, reason: full ? "" : `paid ${currency} ${amount} but order total is ₦${o.total}` };
}

export default async (req) => {
  if (req.method !== "POST") return json(405, { ok: false, error: "method_not_allowed" });
  if (!bachs.on() || !supa.on()) return json(503, { ok: false, error: "not_configured" });
  let b;
  try { b = await req.json(); } catch (e) { return json(400, { ok: false, error: "bad_request" }); }
  const user = await supa.userFromToken(clip(b.token, 4000));
  const no = clip(b.no, 60);
  const res = await confirmBachsOrder(no);
  if (!res.found || (user && res.order.user_id !== user.id)) return json(404, { ok: false, error: "order_not_found" });
  return json(200, { ok: true, paid: !!res.paid, check: !!res.check, total: res.order.total, reason: res.reason || "" });
};
