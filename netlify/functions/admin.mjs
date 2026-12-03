/*
 * Admin page backend (password protected).
 * Netlify environment variable needed: ADMIN_PASSWORD (the password the owner types on /admin).
 * Data lives in the Google Sheet (Products + Orders tabs) through the Apps Script; photos go to Google Drive.
 */
import crypto from "node:crypto";
import { json, clip, callScript, sheetProducts, clearProductCache, loadSite } from "../lib/shared.mjs";

const STATUSES = ["PAID ✓ – arrange delivery", "Delivery arranged", "Delivered ✓", "Cancelled / refunded", "⚠ CHECK PAYMENT", "PAID – waiting for delivery details"];
const pw = () => (process.env.ADMIN_PASSWORD || "").trim();
const secret = () => (process.env.SHEET_TOKEN || "").trim() + "|" + pw();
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
  if (!pw()) return fail(503, "not_configured", "Add ADMIN_PASSWORD in Netlify → Environment variables, then redeploy.");
  if (!(process.env.SHEET_WEBHOOK_URL || "").trim()) return fail(503, "not_configured", "The Google Sheet automation isn't set up yet (SHEET_WEBHOOK_URL).");

  let b;
  try { b = await req.json(); } catch (e) { return fail(400, "bad_request"); }
  const action = clip(b.action, 30);

  if (action === "login") {
    if (same(clip(b.password, 200).trim(), pw())) return json(200, { ok: true, token: makeToken() });
    await new Promise((r) => setTimeout(r, 800)); // slow down guessing
    return fail(401, "wrong_password", "That password is not correct.");
  }
  if (!validToken(b.token)) return fail(401, "login_required", "Please log in again.");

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
