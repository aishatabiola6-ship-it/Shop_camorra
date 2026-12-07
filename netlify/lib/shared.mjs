/*
 * Shared helpers for the order automation (runs on Netlify, never in the browser).
 *
 * Environment variables (Netlify -> Project configuration -> Environment variables):
 *   FLW_SECRET_KEY     Flutterwave SECRET key (FLWSECK_TEST-... or FLWSECK-...)
 *   FLW_WEBHOOK_HASH   Any secret phrase; the same text goes in Flutterwave -> Settings -> Webhooks -> Secret hash
 *   SHEET_WEBHOOK_URL  The Google Apps Script web-app URL (see automation/SETUP.md)
 *   SHEET_TOKEN        Any secret phrase; the same text goes in the Apps Script TOKEN line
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
    ? `https://api.flutterwave.com/v3/transactions/${transactionId}/verify`
    : `https://api.flutterwave.com/v3/transactions/verify_by_reference?tx_ref=${encodeURIComponent(txRef)}`;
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
/** Products managed on the admin page (Google Sheet "Products" tab). Cached for 60 seconds. */
let sheetCache = { at: 0, list: null };
export async function sheetProducts({ fresh = false } = {}) {
  if (!fresh && sheetCache.list && Date.now() - sheetCache.at < 60000) return sheetCache.list;
  if (!env("SHEET_WEBHOOK_URL")) return null;
  const r = await callScript({ action: "products_list" });
  if (!r.ok || !r.body) return null;
  const list = globalThis.parseProductRows([r.body.head || [], ...(r.body.rows || [])]);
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
  const url = env("SHEET_WEBHOOK_URL");
  if (!url) { console.error("[sheet] SHEET_WEBHOOK_URL is not set"); return { ok: false, error: "SHEET_WEBHOOK_URL is not set in Netlify" }; }
  const what = payload.action === "email" ? `email "${String(payload.subject || "").slice(0, 60)}"` : payload.action ? `action ${payload.action}` : `order row ${payload.ref}`;
  try {
    const r = await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ ...payload, token: env("SHEET_TOKEN") }),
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

/** Send an email through the Google account that owns the order sheet. */
export function sendEmail({ to, subject, html, text }) {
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
