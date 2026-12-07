/*
 * Called when the customer taps "Pay". With Supabase set up it:
 *   1. prices the bag from the real product list,
 *   2. creates the order as "Awaiting payment" (this reserves the stock – refused if something sold out),
 *   3. returns the order ref + total, which the website uses as the payment reference and amount.
 * Without Supabase it answers { mode: "legacy" } and the website keeps its old flow.
 */
import crypto from "node:crypto";
import { json, clip, supa, sheetProducts, clearProductCache } from "../lib/shared.mjs";

export default async (req) => {
  if (req.method !== "POST") return json(405, { ok: false, error: "method_not_allowed" });
  if (!supa.on()) return json(200, { ok: true, mode: "legacy" });

  let b;
  try { b = await req.json(); } catch (e) { return json(400, { ok: false, error: "bad_request" }); }
  const user = await supa.userFromToken(clip(b.token, 4000));
  if (!user) return json(401, { ok: false, error: "login_required", message: "Please sign in again to check out." });

  const products = (await sheetProducts({ fresh: true })) || [];
  const items = [];
  let total = 0;
  for (const [key, qty] of Object.entries(b.items || {})) {
    const cut = key.indexOf("|");
    const id = cut === -1 ? key : key.slice(0, cut);
    const opt = cut === -1 ? "" : key.slice(cut + 1, cut + 61);
    const p = products.find((x) => x.id === id);
    const q = Math.floor(Number(qty));
    if (!p || !(q >= 1 && q <= 100)) continue;
    const choice = opt && p.options && p.options.values.includes(opt) ? opt : "";
    items.push({ id, opt: choice, label: choice && p.options ? p.options.label : "", name: p.name, price: p.price, qty: q });
    total += p.price * q;
  }
  if (!items.length || !(total > 0)) return json(400, { ok: false, error: "empty", message: "Your bag is empty." });

  // Release this customer's earlier unpaid checkout (e.g. they went back from the payment page) so stock isn't held twice.
  await supa.rest("orders?user_id=eq." + user.id + "&status=eq." + encodeURIComponent("Awaiting payment") + "&payment=eq.pending",
    { method: "PATCH", body: { status: "Cancelled", updated_at: new Date().toISOString() }, prefer: "return=minimal" });

  // Same product in two options -> stock is per product, so the trigger checks each line.
  const no = "PE-" + Date.now().toString(36).toUpperCase() + "-" + crypto.randomBytes(3).toString("hex").toUpperCase();
  const r = await supa.rest("orders", {
    method: "POST", prefer: "return=minimal",
    body: { no, user_id: user.id, email: (user.email || "").toLowerCase(), items, total, status: "Awaiting payment", payment: "pending" }
  });
  if (!r.ok) {
    const msg = JSON.stringify(r.data || "");
    const m = msg.match(/out_of_stock:([\w-]+)/);
    if (m) {
      clearProductCache();
      const p = products.find((x) => x.id === m[1]);
      return json(409, { ok: false, error: "out_of_stock", id: m[1], message: `Sorry, ${p ? p.name : "an item"} just sold out or doesn't have enough left. Please update your bag.` });
    }
    return json(502, { ok: false, error: "db_error", message: "We couldn't start your order. Please try again." });
  }
  clearProductCache();
  return json(200, { ok: true, no, total });
};
