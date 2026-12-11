/*
 * Shared helpers for the order automation (runs on Netlify, never in the browser).
 *
 * Environment variables (Netlify -> Project configuration -> Environment variables):
 *   FLW_SECRET_KEY     Flutterwave SECRET key (FLWSECK_TEST-... or FLWSECK-...)
 *   FLW_WEBHOOK_HASH   Any secret phrase; the same text goes in Flutterwave -> Settings -> Webhooks -> Secret hash
 *   EMAIL_SCRIPT_URL   The Gmail email script web-app URL (automation/email-script.gs) – old name SHEET_WEBHOOK_URL
 *   EMAIL_TOKEN        Secret phrase; the same text goes in the email script's TOKEN line – old name SHEET_TOKEN
 *   SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY  Database (orders, products, accounts)
 */
import "./win.mjs";
import "../../config.js";        // window.STORE_CONFIG
import "../../products.js";      // window.PRODUCTS (built-in list)
import "../../products-sheet.js"; // window.parseProductRows / parseProductsCsv

/*
 * Settings (secret keys etc.). Netlify: process.env. Cloudflare Pages: the handler calls setEnv(context.env).
 */
let ENV = null;
export function setEnv(obj) { ENV = obj || {}; }
export function env(name) {
  const src = ENV || (typeof process !== "undefined" && process.env) || {};
  const v = src[name];
  return v == null ? "" : String(v).trim();
}
// The Gmail email script (sends every email from the admin's Gmail). Old setting names still work.
export const emailScriptUrl = () => env("EMAIL_SCRIPT_URL") || env("SHEET_WEBHOOK_URL");
export const emailToken = () => env("EMAIL_TOKEN") || env("SHEET_TOKEN");
// Secret used to sign login codes and admin logins.
export const signingSecret = () => emailToken() || env("SUPABASE_SERVICE_ROLE_KEY");

// Guest checkout: a guest order's access token is derived from the order number with a server secret (nothing extra is stored).
import nodeCrypto from "node:crypto";
export const guestTokenFor = (no) => nodeCrypto.createHmac("sha256", signingSecret()).update("guest|" + no).digest("hex").slice(0, 40);
export const guestTokenOk = (no, tok) => {
  const a = Buffer.from(guestTokenFor(no)), b = Buffer.from(String(tok || ""));
  return a.length === b.length && nodeCrypto.timingSafeEqual(a, b);
};

export const json = (status, body) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

const clip = (v, n = 500) => String(v == null ? "" : v).trim().slice(0, n);
export { clip };

/** Ask Flutterwave directly whether a payment really succeeded. */
export async function verifyTransaction({ transactionId, txRef }) {
  const key = env("FLW_SECRET_KEY");
  if (!key) return { configured: false };
  const byId = transactionId && /^\d+$/.test(String(transactionId));
  if (!byId && !txRef) return { configured: true, ok: false, reason: "no payment reference" };
  const url = byId
    ? `${env("FLW_API_BASE") || "https://api.flutterwave.com"}/v3/transactions/${transactionId}/verify`
    : `${env("FLW_API_BASE") || "https://api.flutterwave.com"}/v3/transactions/verify_by_reference?tx_ref=${encodeURIComponent(txRef)}`;
  try {
    const r = await fetch(url, { headers: { Authorization: `Bearer ${key}` } });
    const body = await r.json().catch(() => ({}));
    const d = body && body.data;
    if (!r.ok || !d) return { configured: true, ok: false, reason: (body && body.message) || "payment not found" };
    return { configured: true, ok: d.status === "successful", data: d, reason: d.status !== "successful" ? "payment status: " + d.status : "" };
  } catch (e) {
    return { configured: true, ok: false, reason: "could not reach Flutterwave" };
  }
}

/**
 * Load the store settings and real prices (customers can't change these in their browser).
 * 1st choice: the copies shipped with the function (netlify.toml -> included_files).
 * Backup: download them from the live site.
 */
/* ===================== Supabase (database, accounts, photos) =====================
 * Settings: SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY (server only – never put the service key in the website).
 */
export const supa = {
  on: () => !!(env("SUPABASE_URL") && env("SUPABASE_SERVICE_ROLE_KEY")),
  base: () => env("SUPABASE_URL").replace(/\/+$/, ""),
  headers(extra) { const k = env("SUPABASE_SERVICE_ROLE_KEY"); return { apikey: k, Authorization: "Bearer " + k, ...extra }; },
  async call(path, { method = "GET", body, prefer, raw, contentType } = {}) {
    try {
      const r = await fetch(this.base() + path, {
        method,
        headers: this.headers({ ...(raw ? { "Content-Type": contentType || "application/octet-stream" } : body !== undefined ? { "Content-Type": "application/json" } : {}), ...(prefer ? { Prefer: prefer } : {}) }),
        body: raw ? raw : body !== undefined ? JSON.stringify(body) : undefined
      });
      const text = await r.text();
      let data = null; try { data = text ? JSON.parse(text) : null; } catch (e) { data = text; }
      if (!r.ok) console.error(`[supabase] ${method} ${path.split("?")[0]} → ${r.status} ${typeof data === "string" ? data.slice(0, 200) : JSON.stringify(data).slice(0, 300)}`);
      return { ok: r.ok, status: r.status, data };
    } catch (e) {
      console.error("[supabase] could not reach Supabase:", e && e.message);
      return { ok: false, status: 0, data: null };
    }
  },
  rest(path, opts) { return this.call("/rest/v1/" + path, opts); },
  auth(path, opts) { return this.call("/auth/v1/" + path, opts); },
  /** The signed-in customer for an access token from the website, or null. */
  async userFromToken(token) {
    if (!token) return null;
    try {
      const r = await fetch(this.base() + "/auth/v1/user", { headers: { apikey: env("SUPABASE_SERVICE_ROLE_KEY"), Authorization: "Bearer " + token } });
      if (!r.ok) return null;
      const u = await r.json();
      return u && u.id ? u : null;
    } catch (e) { return null; }
  },
  photoUrl(name) { return this.base() + "/storage/v1/object/public/product-photos/" + name; }
};

// Supabase row -> website product
export const rowToProduct = (r) => ({ ...(r.data || {}), id: r.id, price: Number(r.price), stock: Number(r.stock), inStock: Number(r.stock) > 0, sort: r.sort });
// website product -> Supabase row
export function productToRow(p, sort) {
  const data = {
    name: p.name, category: p.category || "Other", color: p.color || "#9c2a56",
    images: p.images || [], description: p.description || "", features: p.features || [], howItWorks: p.howItWorks || []
  };
  if (p.note) data.note = p.note;
  if (p.options && p.options.values && p.options.values.length) data.options = p.options;
  const stock = p.stock != null && p.stock !== "" ? Math.max(0, Math.floor(Number(p.stock) || 0)) : p.inStock === false ? 0 : 10;
  return { id: p.id, data, price: Math.round(Number(p.price)), stock, sort: sort != null ? sort : (p.sort || 0), updated_at: new Date().toISOString() };
}

/** Products managed on the admin page: Supabase if set up, otherwise the Google Sheet "Products" tab. Cached 60s. */
let sheetCache = { at: 0, list: null };
export async function sheetProducts({ fresh = false } = {}) {
  if (!fresh && sheetCache.list && Date.now() - sheetCache.at < 60000) return sheetCache.list;
  let list = null;
  if (supa.on()) {
    const r = await supa.rest("products?select=*&order=sort.asc,id.asc");
    if (!r.ok || !Array.isArray(r.data)) return null;
    list = r.data.map(rowToProduct);
  } else {
    if (!env("SHEET_WEBHOOK_URL")) return null;
    const r = await callScript({ action: "products_list" });
    if (!r.ok || !r.body) return null;
    list = globalThis.parseProductRows([r.body.head || [], ...(r.body.rows || [])]);
  }
  sheetCache = { at: Date.now(), list };
  return list;
}
export function clearProductCache() { sheetCache = { at: 0, list: null }; }

export async function loadSite(origin, { skipSheet = false } = {}) {
  const site = { config: globalThis.window.STORE_CONFIG || {}, products: globalThis.window.PRODUCTS || [], source: "built-in" };
  if (skipSheet) return site;
  // Products edited on the admin page (or a published CSV sheet) take priority over products.js.
  try {
    const managed = await sheetProducts();
    if (managed && managed.length) return { ...site, products: managed, source: "admin" };
  } catch (e) { console.error("[products] admin products unavailable:", e && e.message); }
  const url = site.config.productsSheetCsv;
  if (url) {
    try {
      const r = await fetch(url);
      if (!r.ok) throw new Error("HTTP " + r.status);
      const list = globalThis.parseProductsCsv(await r.text());
      if (list.length) return { ...site, products: list, source: "sheet" };
    } catch (e) { console.error("[products] could not read the products sheet, using products.js:", e && e.message); }
  }
  return site;
}

export async function loadProducts(origin) {
  return (await loadSite(origin)).products;
}

/** Work out the order total from product ids and quantities. */
export function priceOrder(products, items) {
  const lines = [];
  let total = 0;
  for (const [key, qty] of Object.entries(items || {})) {
    const cut = key.indexOf("|");
    const id = cut === -1 ? key : key.slice(0, cut);
    const opt = cut === -1 ? "" : key.slice(cut + 1, cut + 61);
    const p = products.find((x) => x.id === id);
    const q = Math.floor(Number(qty));
    if (!p || !(q >= 1 && q <= 1000)) continue;
    // only accept choices the product really offers
    const choice = opt && p.options && p.options.values.includes(opt) ? ` (${p.options.label}: ${opt})` : "";
    total += p.price * q;
    lines.push(`${p.name}${choice} x${q} = ₦${(p.price * q).toLocaleString("en-NG")}`);
  }
  return { total, lines };
}

/** Turn 0803... into 234803... for wa.me links. */
export function waNumber(n) {
  let d = String(n || "").replace(/\D/g, "");
  if (d.startsWith("0")) d = "234" + d.slice(1);
  return d;
}

/** Send data to the Google Apps Script (adds/updates an order row, or sends an email). Returns true/false. */
export async function sendToSheet(payload) {
  return (await callScript(payload)).ok;
}

/** Same as sendToSheet but returns { ok, error } with Google's error message. */
export async function callScript(payload) {
  const url = emailScriptUrl();
  if (!url) { console.error("[email] EMAIL_SCRIPT_URL is not set"); return { ok: false, error: "EMAIL_SCRIPT_URL is not set" }; }
  const what = payload.action === "email" ? `email "${String(payload.subject || "").slice(0, 60)}"` : payload.action ? `action ${payload.action}` : `order row ${payload.ref}`;
  try {
    const r = await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ ...payload, token: emailToken() }),
      redirect: "follow"
    });
    const text = await r.text();
    let body = null;
    try { body = JSON.parse(text); } catch (e) { /* not JSON – probably a Google error page */ }
    if (r.ok && body && body.ok) { if (payload.action !== "products_list") console.log(`[sheet] OK: ${what}`); return { ok: true, body }; }
    // Google error pages hide the real message inside HTML – pull out the readable part.
    const plain = text.replace(/<style[\s\S]*?<\/style>/gi, " ").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
    const error = `HTTP ${r.status} – ${body ? JSON.stringify(body) : plain.slice(0, 500)}`;
    console.error(`[sheet] FAILED: ${what} – ${error}`);
    return { ok: false, error, body };
  } catch (e) {
    console.error(`[sheet] FAILED: ${what} – could not reach Google: ${e && e.message}`);
    return { ok: false, error: "could not reach Google: " + (e && e.message) };
  }
}

/** Mail service (no Google login needed): BREVO_API_KEY or RESEND_API_KEY, plus EMAIL_FROM = the sender address. */
export const mailService = () => (env("BREVO_API_KEY") && env("EMAIL_FROM") ? "brevo" : env("RESEND_API_KEY") && env("EMAIL_FROM") ? "resend" : "");
/** True when some way of sending emails is set up. */
export const emailOn = () => !!(mailService() || emailScriptUrl());

async function sendViaService(kind, { to, subject, html, text }) {
  const from = env("EMAIL_FROM"), name = "Preshy Emporium";
  try {
    const r = kind === "brevo"
      ? await fetch("https://api.brevo.com/v3/smtp/email", {
          method: "POST", headers: { "api-key": env("BREVO_API_KEY"), "content-type": "application/json", accept: "application/json" },
          body: JSON.stringify({ sender: { name, email: from }, to: [{ email: to }], subject, htmlContent: html || `<p>${escHtml(text || "")}</p>`, textContent: text || undefined })
        })
      : await fetch("https://api.resend.com/emails", {
          method: "POST", headers: { Authorization: "Bearer " + env("RESEND_API_KEY"), "content-type": "application/json" },
          body: JSON.stringify({ from: `${name} <${from}>`, to: [to], subject, html: html || undefined, text: text || undefined })
        });
    if (r.ok) { console.log(`[email] OK via ${kind}: "${String(subject).slice(0, 60)}"`); return true; }
    console.error(`[email] FAILED via ${kind}: HTTP ${r.status} ${(await r.text()).slice(0, 400)}`);
  } catch (e) { console.error(`[email] FAILED via ${kind}: ${e && e.message}`); }
  return false;
}

/** Send an email: through the mail service if set up, otherwise through the Gmail script. */
export async function sendEmail({ to, subject, html, text }) {
  const kind = mailService();
  if (kind) return sendViaService(kind, { to, subject, html, text });
  return sendToSheet({ action: "email", to, subject, html, text });
}

const escHtml = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
export { escHtml };

/** Wrap email content in a simple branded layout. */
export function emailLayout(config, title, innerHtml) {
  const wa = config.whatsapp ? "+" + String(config.whatsapp).replace(/^(\d{3})(\d{3})(\d{3})(\d+)$/, "$1 $2 $3 $4") : "";
  return `<!doctype html><html><body style="margin:0;background:#f6eef3;font-family:Arial,Helvetica,sans-serif;color:#2a1526">
  <div style="max-width:560px;margin:0 auto;padding:24px 16px">
    <div style="background:#140a12;border-radius:16px 16px 0 0;padding:22px;text-align:center">
      <span style="font-family:Georgia,serif;font-size:26px;font-weight:bold;color:#f6e9f1">Preshy <span style="color:#ff7aa8">Emporium</span></span>
    </div>
    <div style="background:#ffffff;border-radius:0 0 16px 16px;padding:26px 24px;line-height:1.6;font-size:15px">
      <h2 style="margin:0 0 14px;font-family:Georgia,serif;color:#140a12">${escHtml(title)}</h2>
      ${innerHtml}
      <hr style="border:none;border-top:1px solid #eee;margin:24px 0 14px">
      <p style="font-size:13px;color:#7a6070;margin:0">Questions? WhatsApp us on <a href="https://wa.me/${escHtml(config.whatsapp || "")}" style="color:#c2185b">${escHtml(wa)}</a>${config.tiktok ? ` · <a href="${escHtml(config.tiktok)}" style="color:#c2185b">TikTok</a>` : ""}</p>
      <p style="font-size:12px;color:#9a8090;margin:6px 0 0">For adults 18+ only. All orders are packed discreetly.</p>
    </div>
  </div></body></html>`;
}
