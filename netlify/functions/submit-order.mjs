/*
 * Called by the website when the customer submits their delivery details after paying.
 * 1. Recalculates the order total from the real prices.
 * 2. Asks Flutterwave whether the payment really succeeded for the right amount.
 * 3. Saves the order (Supabase: marks it paid and saves the customer's details; otherwise the Google Sheet)
 *    and emails the shop owner.
 * 4. Emails the customer an order confirmation (only when the payment is verified).
 */
import { json, clip, verifyTransaction, loadSite, priceOrder, waNumber, sendToSheet, sendEmail, emailLayout, escHtml, supa, guestTokenOk } from "../lib/shared.mjs";
import { confirmBachsOrder } from "./bachs-verify.mjs";

const naira = (n) => "₦" + Number(n || 0).toLocaleString("en-NG");

export default async (req) => {
  if (req.method !== "POST") return json(405, { ok: false, error: "method_not_allowed" });

  let b;
  try { b = await req.json(); } catch (e) { return json(400, { ok: false, error: "bad_request" }); }

  const order = {
    ref: clip(b.txRef, 60),
    transactionId: clip(b.transactionId, 30),
    name: clip(b.name, 120),
    whatsapp: clip(b.whatsapp, 30),
    address: clip(b.address, 500),
    note: clip(b.note, 500),
    email: clip(b.email, 120)
  };
  if (!order.ref || !order.name || !order.whatsapp || !order.address) {
    return json(400, { ok: false, error: "missing_fields" });
  }

  // Bachs orders are confirmed with Bachs (and may already be marked paid by the return page or webhook).
  let v = null;
  if (supa.on()) {
    const pre = await supa.rest("orders?select=provider,payment,paid,total,pay_ref,user_id&no=eq." + encodeURIComponent(order.ref));
    const po = pre.ok && Array.isArray(pre.data) ? pre.data[0] : null;
    // Guest orders (no account) can only be completed by the browser that started them.
    if (po && !po.user_id && !guestTokenOk(order.ref, clip(b.guestToken, 100)))
      return json(403, { ok: false, error: "forbidden", message: "We couldn't match this order to your browser. Please message us on WhatsApp with your order ref." });
    if (po && po.provider === "bachs") {
      const res = await confirmBachsOrder(order.ref);
      const fresh = res.order || po;
      v = res.paid
        ? { configured: true, ok: true, data: { tx_ref: order.ref, currency: "NGN", amount: fresh.paid || fresh.total, id: fresh.pay_ref || "bachs" } }
        : { configured: true, ok: false, reason: res.reason || "payment not confirmed by Bachs yet" };
    }
  }
  if (!v) v = await verifyTransaction({ transactionId: order.transactionId, txRef: order.ref });
  if (!v.configured) return json(503, { ok: false, error: "not_configured" });

  let products = [], config = {};
  try { ({ products, config } = await loadSite(new URL(req.url).origin)); }
  catch (e) { /* keep defaults */ }
  let { total, lines } = priceOrder(products, b.items);

  // Supabase: the order was created at checkout (order-start); use its saved items and total.
  let dbOrder = null;
  if (supa.on()) {
    const r = await supa.rest("orders?select=*&no=eq." + encodeURIComponent(order.ref));
    dbOrder = r.ok && Array.isArray(r.data) ? r.data[0] : null;
    if (!dbOrder) return json(404, { ok: false, error: "order_not_found", message: "We couldn't find this order. Please contact us on WhatsApp." });
    total = dbOrder.total;
    lines = (dbOrder.items || []).map((it) => `${it.name}${it.opt ? ` (${it.label || "Option"}: ${it.opt})` : ""} x${it.qty} = ${naira(it.price * it.qty)}`);
    if (!order.email) order.email = dbOrder.email || "";
  }

  let verified = false;
  let problem = v.reason || "";
  if (v.ok) {
    const d = v.data;
    if (d.tx_ref !== order.ref) problem = "payment reference does not match";
    else if (d.currency !== "NGN") problem = "wrong currency: " + d.currency;
    else if (!(total > 0)) problem = "could not work out order total";
    else if (Number(d.amount) < total) problem = `paid ₦${d.amount} but order total is ₦${total}`;
    else verified = true;
  }

  const customerEmail = order.email || (v.ok && v.data.customer ? v.data.customer.email : "");

  if (dbOrder) {
    const upd = await supa.rest("orders?no=eq." + encodeURIComponent(order.ref), {
      method: "PATCH", prefer: "return=minimal",
      body: {
        name: order.name, phone: order.whatsapp, address: order.address, note: order.note || null,
        payment: verified ? "paid" : "check", paid: v.ok ? Math.round(Number(v.data.amount)) : null,
        pay_ref: v.ok ? String(v.data.id) : order.transactionId || null,
        ...(verified && dbOrder.status === "Awaiting payment" ? { status: "Processing" } : {}),
        updated_at: new Date().toISOString()
      }
    });
    if (dbOrder.user_id) {
      await supa.rest("profiles?id=eq." + dbOrder.user_id, { method: "PATCH", prefer: "return=minimal", body: { name: order.name, phone: order.whatsapp, address: order.address } });
    }
    const ownerTo = config.adminEmail || config.email;
    if (ownerTo) await sendEmail(ownerAlert(config, order, ownerTo, lines, total, v, verified, problem));
    let customerEmailed = false;
    if (verified && customerEmail) customerEmailed = await sendEmail(orderConfirmation(config, order, customerEmail, lines, v.data.amount));
    return json(200, { ok: true, verified, saved: upd.ok, customerEmailed, problem: verified ? "" : problem });
  }

  const saved = await sendToSheet({
    ref: order.ref,
    status: verified ? "PAID ✓ – arrange delivery" : "⚠ CHECK PAYMENT – " + problem,
    amount: v.ok ? Number(v.data.amount).toLocaleString("en-NG") : "",
    expected: Number(total).toLocaleString("en-NG"),
    items: lines.join("\n"),
    name: order.name,
    whatsapp: order.whatsapp,
    waLink: "https://wa.me/" + waNumber(order.whatsapp),
    address: order.address,
    note: order.note,
    email: customerEmail,
    flwId: v.ok ? v.data.id : order.transactionId,
    verified,
    notify: true
  });

  let customerEmailed = false;
  if (verified && customerEmail) {
    customerEmailed = await sendEmail(orderConfirmation(config, order, customerEmail, lines, v.data.amount));
  }

  return json(200, { ok: true, verified, saved, customerEmailed, problem: verified ? "" : problem });
};

// Email to the shop owner for every order (sent from the admin Gmail, to the admin email).
function ownerAlert(config, order, to, lines, total, v, verified, problem) {
  const wa = "https://wa.me/" + waNumber(order.whatsapp);
  const paid = v.ok ? naira(v.data.amount) : "?";
  const rows = [
    ["Order ref", order.ref], ["Paid", paid + " (order total " + naira(total) + ")"], ["Name", order.name],
    ["WhatsApp", order.whatsapp], ["Address", order.address], ...(order.note ? [["Note", order.note]] : [])
  ];
  return {
    to,
    subject: (verified ? "✅ New paid order " : "⚠️ Order to check ") + order.ref + " – " + order.name,
    text: [verified ? "A new order has been PAID and verified." : "An order came in but the payment could NOT be verified: " + problem + ". Check your payment dashboard before sending.", "",
      ...rows.map(([k, x]) => k + ": " + x), "", "Items:", ...lines, "", "Message the customer about the delivery date and fee:", wa, "", "Manage orders: your shop's /admin page"].join("\n"),
    html: emailLayout(config, verified ? "New paid order 🎉" : "Order to check ⚠️", `
      <p>${verified ? "A new order has been <b>paid and verified</b>." : "An order came in but the payment could <b>not</b> be verified (" + escHtml(problem) + "). Check your payment dashboard before sending anything."}</p>
      <table style="width:100%;border-collapse:collapse;font-size:14px">${rows.map(([k, x]) => `<tr><td style="padding:6px 0;color:#7a6070;width:110px">${escHtml(k)}</td><td style="padding:6px 0">${escHtml(x)}</td></tr>`).join("")}</table>
      <p style="margin:14px 0 4px"><b>Items</b></p>
      <div style="background:#f6eef3;border-radius:10px;padding:10px 14px;font-size:14px">${lines.map((l) => escHtml(l)).join("<br>")}</div>
      <p style="margin:22px 0"><a href="${escHtml(wa)}" style="background:#25d366;color:#fff;text-decoration:none;padding:12px 20px;border-radius:999px;font-weight:bold">WhatsApp the customer</a></p>`)
  };
}

function orderConfirmation(config, order, to, lines, paid) {
  const store = config.name || "Preshy Emporium";
  const naira = (n) => "₦" + Number(n).toLocaleString("en-NG");
  const rows = lines.map((l) => {
    const [item, amount] = l.split(" = ");
    return `<tr><td style="padding:8px 0;border-bottom:1px solid #f0e4ea">${escHtml(item)}</td><td style="padding:8px 0;border-bottom:1px solid #f0e4ea;text-align:right;white-space:nowrap">${escHtml(amount)}</td></tr>`;
  }).join("");
  return {
    to,
    subject: `Order confirmed – ${order.ref} | ${store}`,
    text: [
      `Hi ${order.name.split(" ")[0]}, thank you for your order!`, "",
      `Order ref: ${order.ref}`, ...lines, `Paid: ${naira(paid)}`, "",
      `Delivery to: ${order.address}`, "",
      `Your delivery date and delivery fee will be sent to you on WhatsApp at ${order.whatsapp}.`,
      config.whatsapp ? `Questions? WhatsApp us: https://wa.me/${config.whatsapp}` : ""
    ].join("\n"),
    html: emailLayout(config, "Thank you for your order!", `
      <p>Hi ${escHtml(order.name.split(" ")[0])},</p>
      <p>We've received your payment and your order is confirmed.</p>
      <p style="margin:0 0 6px"><strong>Order ref:</strong> ${escHtml(order.ref)}</p>
      <table style="width:100%;border-collapse:collapse;font-size:14px;margin:8px 0 6px">${rows}
        <tr><td style="padding:10px 0;font-weight:bold">Paid</td><td style="padding:10px 0;text-align:right;font-weight:bold">${escHtml(naira(paid))}</td></tr>
      </table>
      <p style="margin:14px 0 4px"><strong>Delivery to:</strong><br>${escHtml(order.address)}</p>
      <p style="background:#f6eef3;border-radius:10px;padding:12px 14px;margin:18px 0">📦 Your <strong>delivery date</strong> and <strong>delivery fee</strong> will be sent to you on WhatsApp at <strong>${escHtml(order.whatsapp)}</strong>.</p>
      <p style="color:#7a6070">Your parcel will be packed discreetly with no product names on it.</p>`)
  };
}
