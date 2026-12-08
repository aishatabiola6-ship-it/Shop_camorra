/*
 * Admin page backend (password protected).
 * Login: a 6-digit code emailed to the admin email (config.js adminEmail, or ADMIN_EMAIL setting).
 * Optional backup: ADMIN_PASSWORD setting.
 * Data lives in the Google Sheet (Products + Orders tabs) through the Apps Script; photos go to Google Drive.
 */
import crypto from "node:crypto";
import { json, clip, callScript, sheetProducts, clearProductCache, loadSite, env, sendEmail, emailLayout, supa, productToRow, signingSecret, emailScriptUrl, emailOn, waNumber } from "../lib/shared.mjs";

const STATUSES = ["PAID ✓ – arrange delivery", "Delivery arranged", "Delivered ✓", "Cancelled / refunded", "⚠ CHECK PAYMENT", "PAID – waiting for delivery details"];
const pw = () => env("ADMIN_PASSWORD");
const adminEmail = () => (env("ADMIN_EMAIL") || (globalThis.window && globalThis.window.STORE_CONFIG && globalThis.window.STORE_CONFIG.adminEmail) || "").toLowerCase();
const secret = () => signingSecret() + "|" + adminEmail() + "|" + pw();
const codeSig = (email, code, exp) => crypto.createHmac("sha256", secret()).update(`admin-code|${email}|${code}|${exp}`).digest("hex");
let lastCodeAt = 0; // simple cooldown so the login can't be used to flood the inbox
const same = (a, b) => { const x = Buffer.from(String(a)), y = Buffer.from(String(b)); return x.length === y.length && crypto.timingSafeEqual(x, y); };
const sign = (exp) => crypto.createHmac("sha256", secret()).update("admin|" + exp).digest("hex");
const makeToken = () => { const exp = Date.now() + 7 * 24 * 3600 * 1000; return exp + "." + sign(exp); };
const validToken = (t) => {
  const [exp, sig] = String(t || "").split(".");
  return !!(exp && sig && Date.now() < Number(exp) && same(sig, sign(exp)));
};
const slug = (s) => String(s).toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60);
const fail = (status, error, message) => json(status, { ok: false, error, message });

// product (website shape) -> sheet row
function toRow(p) {
  const clean = (s, n = 2000) => clip(s, n).replace(/\s+/g, " ");
  const items = (a, sep) => (Array.isArray(a) ? a : String(a || "").split(/\n|\|/)).map((x) => clean(x, 400).replace(/\|/g, "/")).filter(Boolean).join(sep);
  const opts = (p.options && Array.isArray(p.options.values) ? p.options.values : []).map((x) => clean(x, 60).replace(/[,|]/g, " ")).filter(Boolean);
  const photos = (Array.isArray(p.images) ? p.images : []).map((x) => clip(x, 400)).filter((u) => /^(https:\/\/|images\/)/.test(u));
  return {
    id: p.id,
    name: clean(p.name, 150),
    category: clean(p.category || "Other", 60),
    price: Math.round(Number(p.price)),
    in_stock: p.inStock === false ? "No" : "Yes",
    option_name: opts.length ? clean((p.options && p.options.label) || "Option", 40) : "",
    options: opts.join(", "),
    description: clean(p.description, 3000),
    features: items(p.features, " | "),
    how_it_works: items(p.howItWorks, " | "),
    note: clean(p.note || "", 800),
    photos: photos.join(", ")
  };
}

export default async (req) => {
  if (req.method !== "POST") return fail(405, "method_not_allowed");
  if (!signingSecret() || (!supa.on() && !emailOn())) return fail(503, "not_configured", "The backend isn't set up yet (Supabase and the email script settings).");
  if (!adminEmail() && !pw()) return fail(503, "not_configured", "Set adminEmail in config.js (or ADMIN_PASSWORD).");

  let b;
  try { b = await req.json(); } catch (e) { return fail(400, "bad_request"); }
  const action = clip(b.action, 30);

  if (action === "login_code") {
    const email = clip(b.email, 120).trim().toLowerCase();
    if (!adminEmail() || email !== adminEmail()) {
      await new Promise((r) => setTimeout(r, 600));
      return fail(403, "not_admin", "That email isn't the admin email for this shop.");
    }
    if (Date.now() - lastCodeAt < 30000) return fail(429, "too_soon", "A code was just sent. Please wait 30 seconds and check your inbox (and spam).");
    lastCodeAt = Date.now();
    const code = String(crypto.randomInt(100000, 1000000));
    const exp = Date.now() + 10 * 60 * 1000;
    const config = (globalThis.window && globalThis.window.STORE_CONFIG) || {};
    const sent = await sendEmail({
      to: email,
      subject: `${code} is your Preshy Admin login code`,
      text: `Your admin login code is ${code}. It expires in 10 minutes. If you didn't try to log in, ignore this email.`,
      html: emailLayout(config, "Admin login code", `<p>Use this code to log in to your shop's admin page:</p>
        <p style="font-size:34px;letter-spacing:8px;font-weight:bold;color:#c2185b;margin:18px 0">${code}</p>
        <p style="color:#7a6070">It expires in 10 minutes. If you didn't try to log in, you can ignore this email.</p>`)
    });
    if (!sent) { lastCodeAt = 0; return fail(502, "send_failed", "Couldn't send the code. Check the Google script setup and try again."); }
    return json(200, { ok: true, pending: codeSig(email, code, exp), expires: exp });
  }
  if (action === "login_verify") {
    const email = clip(b.email, 120).trim().toLowerCase();
    const code = clip(b.code, 6).trim(), exp = Number(b.expires) || 0, pending = clip(b.pending, 64);
    if (email !== adminEmail() || !/^\d{6}$/.test(code) || !pending) return fail(401, "wrong_code", "That code is not correct.");
    if (Date.now() > exp) return fail(401, "expired", "That code has expired. Tap \"Send a new code\".");
    if (!same(codeSig(email, code, exp), pending)) { await new Promise((r) => setTimeout(r, 800)); return fail(401, "wrong_code", "That code is not correct."); }
    return json(200, { ok: true, token: makeToken() });
  }

  if (action === "login") {
    if (pw() && same(clip(b.password, 200).trim(), pw())) return json(200, { ok: true, token: makeToken() });
    await new Promise((r) => setTimeout(r, 800)); // slow down guessing
    return fail(401, "wrong_password", "That password is not correct.");
  }
  if (!validToken(b.token)) return fail(401, "login_required", "Please log in again.");

  if (supa.on()) {
    try { return await supabaseAdmin(action, b, req); }
    catch (e) { console.error("[admin]", action, e && e.message); return fail(e.status || 500, "error", e.message || "Something went wrong."); }
  }

  const script = async (payload, msg) => {
    const r = await callScript(payload);
    if (!r.ok) {
      const old = r.body && r.body.error === "missing ref";
      throw Object.assign(new Error(old ? "Update the Google script to the latest version (see the setup guide)." : msg || (r.body && r.body.error) || r.error), { status: 502 });
    }
    return r.body;
  };

  try {
    switch (action) {
      case "orders": {
        const d = await script({ action: "orders_list" }, "Couldn't load orders.");
        return json(200, { ok: true, head: d.head, rows: d.rows, statuses: STATUSES });
      }
      case "order_status": {
        const status = clip(b.status, 60);
        if (!STATUSES.includes(status)) return fail(400, "bad_status");
        await script({ action: "orders_update", ref: clip(b.ref, 60), status }, "Couldn't update the order.");
        return json(200, { ok: true });
      }
      case "products": {
        const list = await sheetProducts({ fresh: true });
        if (list === null) return fail(502, "sheet_error", "Couldn't reach the Google Sheet. Update the Google script to the latest version (see the setup guide).");
        return json(200, { ok: true, products: list });
      }
      case "product_save": {
        const p = b.product || {};
        if (!clip(p.name, 150)) return fail(400, "missing_name", "Please give the product a name.");
        if (!(Number(p.price) > 0)) return fail(400, "bad_price", "Please enter a price (numbers only).");
        const current = (await sheetProducts({ fresh: true })) || [];
        let id = clip(p.id, 60);
        const isNew = !id || !current.some((x) => x.id === id);
        if (!id) {
          const base = slug(p.name) || "product";
          id = base; let n = 2;
          while (current.some((x) => x.id === id)) id = base + "-" + n++;
        }
        const row = toRow({ ...p, id });
        await script({ action: "products_save", product: row, position: isNew ? "top" : "" }, "Couldn't save the product.");
        clearProductCache();
        return json(200, { ok: true, id, created: isNew });
      }
      case "product_delete": {
        await script({ action: "products_delete", id: clip(b.id, 60) }, "Couldn't delete the product.");
        clearProductCache();
        return json(200, { ok: true });
      }
      case "products_import": {
        const site = await loadSite(new URL(req.url).origin, { skipSheet: true });
        const d = await script({ action: "products_replace", rows: site.products.map(toRow) }, "Couldn't import the products.");
        clearProductCache();
        return json(200, { ok: true, count: d.count });
      }
      case "photo_upload": {
        const data = String(b.data || "");
        if (!/^[A-Za-z0-9+/=]+$/.test(data) || data.length > 4_500_000) return fail(400, "bad_photo", "That photo couldn't be uploaded. Try a smaller picture.");
        const d = await script({ action: "photo_upload", data, mime: "image/jpeg", name: clip(b.name, 60) || "photo" }, "Couldn't upload the photo. Open the Google script and run setupAdmin once to allow Google Drive.");
        return json(200, { ok: true, url: d.url });
      }
      default:
        return fail(400, "unknown_action");
    }
  } catch (e) {
    console.error("[admin]", action, e && e.message);
    return fail(e.status || 500, "error", e.message || "Something went wrong.");
  }
};

/* ======================= Supabase backend ======================= */
const DB_STATUSES = ["Awaiting payment", "Processing", "Packed", "Out for delivery", "Delivered", "Cancelled"];
const naira = (n) => "₦" + Number(n || 0).toLocaleString("en-NG");
const dbErr = (msg) => Object.assign(new Error(msg), { status: 502 });

function dbOrderToUi(o) {
  const items = (o.items || []).map((it) => `${it.name}${it.opt ? ` (${it.label || "Option"}: ${it.opt})` : ""} x${it.qty} = ${naira(it.price * it.qty)}`).join("\n");
  return {
    ref: o.no, date: new Date(o.created_at).toLocaleString("en-GB", { timeZone: "Africa/Lagos", dateStyle: "medium", timeStyle: "short" }),
    created: o.created_at, status: o.status, payment: o.payment,
    amount: o.paid != null ? String(o.paid) : "", total: String(o.total), items,
    name: o.name || "", whatsapp: o.phone || "", wa: o.phone ? "https://wa.me/" + waNumber(o.phone) : "",
    address: o.address || "", note: o.note || "", email: o.email || ""
  };
}

async function supabaseAdmin(action, b, req) {
  switch (action) {
    case "orders": {
      // Orders left unpaid for 3 hours are cancelled so their stock comes back.
      const cutoff = new Date(Date.now() - 3 * 3600 * 1000).toISOString();
      await supa.rest("orders?status=eq." + encodeURIComponent("Awaiting payment") + "&payment=eq.pending&created_at=lt." + encodeURIComponent(cutoff),
        { method: "PATCH", body: { status: "Cancelled", updated_at: new Date().toISOString() }, prefer: "return=minimal" });
      const r = await supa.rest("orders?select=*&order=created_at.desc&limit=300");
      if (!r.ok) throw dbErr("Couldn't load orders.");
      return json(200, { ok: true, orders: r.data.map(dbOrderToUi), statuses: DB_STATUSES, backend: "supabase" });
    }
    case "order_status": {
      const status = clip(b.status, 40);
      if (!DB_STATUSES.includes(status)) return fail(400, "bad_status");
      const r = await supa.rest("orders?no=eq." + encodeURIComponent(clip(b.ref, 60)), { method: "PATCH", body: { status, updated_at: new Date().toISOString() }, prefer: "return=minimal" });
      if (!r.ok) throw dbErr("Couldn't update the order.");
      clearProductCache();
      return json(200, { ok: true });
    }
    case "products": {
      const list = await sheetProducts({ fresh: true });
      if (list === null) throw dbErr("Couldn't reach the database.");
      return json(200, { ok: true, products: list, backend: "supabase" });
    }
    case "product_save": {
      const p = b.product || {};
      if (!clip(p.name, 150)) return fail(400, "missing_name", "Please give the product a name.");
      if (!(Number(p.price) > 0)) return fail(400, "bad_price", "Please enter a price (numbers only).");
      const current = (await sheetProducts({ fresh: true })) || [];
      let id = clip(p.id, 60);
      const existing = current.find((x) => x.id === id);
      if (!id) {
        const base = slug(p.name) || "product";
        id = base; let n = 2;
        while (current.some((x) => x.id === id)) id = base + "-" + n++;
      }
      const clean = (v, n) => clip(v, n).replace(/\s+/g, " ");
      const list = (a, n) => (Array.isArray(a) ? a : String(a || "").split("\n")).map((x) => clean(x, n)).filter(Boolean).slice(0, 30);
      const optVals = p.options && Array.isArray(p.options.values) ? list(p.options.values, 60) : [];
      const prod = {
        id, name: clean(p.name, 150), category: clean(p.category || "Other", 60), price: Math.round(Number(p.price)),
        stock: p.stock != null ? p.stock : (existing ? existing.stock : 10),
        description: clean(p.description, 3000), features: list(p.features, 400), howItWorks: list(p.howItWorks, 400),
        note: clean(p.note || "", 800), color: existing && existing.color,
        images: (Array.isArray(p.images) ? p.images : []).map((u) => clip(u, 500)).filter((u) => /^(https:\/\/|images\/)/.test(u) || u.startsWith(supa.base() + "/storage/")).slice(0, 12),
        options: optVals.length ? { label: clean((p.options && p.options.label) || "Option", 40), values: optVals } : null
      };
      const sort = existing ? existing.sort : Math.min(0, ...current.map((x) => Number(x.sort) || 0)) - 1;
      const r = await supa.rest("products?on_conflict=id", { method: "POST", body: productToRow(prod, sort), prefer: "resolution=merge-duplicates,return=minimal" });
      if (!r.ok) throw dbErr("Couldn't save the product.");
      clearProductCache();
      return json(200, { ok: true, id, created: !existing });
    }
    case "stock_add": {
      const n = Math.trunc(Number(b.n));
      if (!n || Math.abs(n) > 10000) return fail(400, "bad_number", "Enter how many items to add.");
      const r = await supa.rest("rpc/add_stock", { method: "POST", body: { pid: clip(b.id, 60), n } });
      if (!r.ok) throw dbErr("Couldn't update the stock.");
      clearProductCache();
      return json(200, { ok: true, stock: Number(r.data) });
    }
    case "product_delete": {
      const r = await supa.rest("products?id=eq." + encodeURIComponent(clip(b.id, 60)), { method: "DELETE", prefer: "return=minimal" });
      if (!r.ok) throw dbErr("Couldn't delete the product.");
      clearProductCache();
      return json(200, { ok: true });
    }
    case "products_import": {
      const current = (await sheetProducts({ fresh: true })) || [];
      if (current.length) return fail(400, "products_exist", "Your products are already set up.");
      const site = await loadSite(new URL(req.url).origin, { skipSheet: true });
      const rows = site.products.map((p, i) => productToRow({ ...p, stock: 10 }, i));
      const r = await supa.rest("products", { method: "POST", body: rows, prefer: "return=minimal" });
      if (!r.ok) throw dbErr("Couldn't import the products.");
      clearProductCache();
      return json(200, { ok: true, count: rows.length });
    }
    case "photo_upload": {
      const data = String(b.data || "");
      if (!/^[A-Za-z0-9+/=]+$/.test(data) || data.length > 4_500_000) return fail(400, "bad_photo", "That photo couldn't be uploaded. Try a smaller picture.");
      const name = (slug(clip(b.name, 40)) || "photo") + "-" + Date.now().toString(36) + crypto.randomBytes(2).toString("hex") + ".jpg";
      const r = await supa.call("/storage/v1/object/product-photos/" + name, { method: "POST", raw: Buffer.from(data, "base64"), contentType: "image/jpeg" });
      if (!r.ok) throw dbErr("Couldn't upload the photo.");
      return json(200, { ok: true, url: supa.photoUrl(name) });
    }
    default:
      return fail(400, "unknown_action");
  }
}

