/*
 * Starts a Bachs payment for an order created by order-start.
 * Returns the Bachs checkout link; the website sends the customer there.
 */
import { json, clip, supa, guestTokenOk } from "../lib/shared.mjs";
import { bachs } from "../lib/bachs.mjs";

export default async (req) => {
  if (req.method !== "POST") return json(405, { ok: false, error: "method_not_allowed" });
  if (!bachs.on() || !supa.on()) return json(503, { ok: false, error: "not_configured", message: "Payments aren't set up yet." });
  let b;
  try { b = await req.json(); } catch (e) { return json(400, { ok: false, error: "bad_request" }); }
  const user = await supa.userFromToken(clip(b.token, 4000));
  const no = clip(b.no, 60);
  const guest = !user && guestTokenOk(no, clip(b.guestToken, 100));
  if (!user && !guest) return json(401, { ok: false, error: "login_required", message: "Please sign in again to check out." });

  const r = await supa.rest("orders?select=*&no=eq." + encodeURIComponent(no));
  const o = r.ok && Array.isArray(r.data) ? r.data[0] : null;
  if (!o || (user ? o.user_id !== user.id : o.user_id)) return json(404, { ok: false, error: "order_not_found" });
  if (o.payment !== "pending") return json(409, { ok: false, error: "already_paid" });

  const origin = new URL(req.url).origin;
  const s = await bachs.createSession({
    orderNo: o.no, amount: o.total, email: o.email || (user && user.email) || "", name: (user && user.user_metadata && user.user_metadata.name) || o.name || "",
    successUrl: `${origin}/?pay=bachs&no=${encodeURIComponent(o.no)}#/pay-return`,
    cancelUrl: `${origin}/?pay=cancelled#/checkout`
  });
  const id = bachs.idOf(s.data), url = bachs.urlOf(s.data);
  if (!s.ok || !url) return json(502, { ok: false, error: "bachs_error", message: "We couldn't open the payment page. Please try again in a moment." });

  await supa.rest("orders?no=eq." + encodeURIComponent(o.no), { method: "PATCH", prefer: "return=minimal", body: { provider: "bachs", pay_ref: id || null, updated_at: new Date().toISOString() } });
  return json(200, { ok: true, url });
};
