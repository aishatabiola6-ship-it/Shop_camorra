/*
 * Setup checker – open https://<your-site>/api/check-setup
 * Shows which parts of the automation are working. Never shows the secret values.
 */
import crypto from "node:crypto";
import { loadSite, callScript, sendEmail, mailService, emailLayout, env, supa, emailScriptUrl, emailToken } from "../lib/shared.mjs";

const escape = (v) => String(v == null ? "" : v).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const same = (a, b) => { const x = Buffer.from(a), y = Buffer.from(b); return x.length === y.length && crypto.timingSafeEqual(x, y); };

/** Optional test email: the form below posts the secret phrase + an address. */
async function testEmail(req, config) {
  if (req.method !== "POST") return "";
  const form = new URLSearchParams(await req.text());
  const phrase = (form.get("phrase") || "").trim();
  const to = (form.get("to") || "").trim();
  const svc = mailService();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) return `<div class="row"><span class="bad">❌</span> Test email not sent – that email address doesn't look right.</div>`;
  const content = {
    to, subject: "Test email from Preshy Emporium",
    text: "If you can read this, customer emails are working.",
    html: emailLayout(config, "Test email", "<p>If you can read this, customer emails (sign-in codes and order confirmations) are working. 🎉</p>")
  };
  if (svc) {
    // No secret phrase with a mail service, so only the admin address may receive test emails.
    const ae = ((config && config.adminEmail) || env("ADMIN_EMAIL") || "").toLowerCase();
    if (to.toLowerCase() !== ae) return `<div class="row"><span class="bad">❌</span> Test email not sent – with the mail service you can only test with the admin email (${escape(ae)}).</div>`;
    const ok = await sendEmail(content);
    return ok
      ? `<div class="row"><span class="ok">✅</span> Test email sent to ${escape(to)}. Check the inbox <b>and spam</b> in the next minute.</div>`
      : `<div class="row"><span class="bad">❌</span> The mail service could not send the test email. Check the key and sender address (EMAIL_FROM), and that the sender is verified in ${svc === "brevo" ? "Brevo" : "Resend"}.</div>`;
  }
  const token = emailToken();
  if (!token || !phrase || !same(phrase, token)) return `<div class="row"><span class="bad">❌</span> Test email not sent – the secret phrase is wrong.</div>`;
  const r = await callScript({ action: "email", ...content });
  return r.ok
    ? `<div class="row"><span class="ok">✅</span> Test email sent to ${escape(to)}. Check the inbox <b>and spam</b> in the next minute. If it's not there, also look in the <b>Sent</b> folder of the Google account that runs the script.</div>`
    : `<div class="row"><span class="bad">❌</span> Google could not send the test email.<div class="help">Error from Google: ${escape(r.error)}</div></div>`;
}

export default async (req) => {
  const has = (k) => !!env(k);
  const rows = [];
  const add = (ok, label, help = "") => rows.push({ ok, label, help });

  // 1. Settings
  const fix = "Add it in Cloudflare → Settings → Variables and Secrets, then retry the deployment.";
  if (mailService()) add(true, "Emails are sent through " + (mailService() === "brevo" ? "Brevo" : "Resend") + " from " + env("EMAIL_FROM"));
  else {
    add(!!emailScriptUrl(), "Has setting EMAIL_SCRIPT_URL (the Gmail email script)", fix + " Or use a mail service instead: BREVO_API_KEY + EMAIL_FROM.");
    add(!!emailToken(), "Has setting EMAIL_TOKEN (the email script's secret phrase)", fix);
  }
  add(has("SUPABASE_URL"), "Has setting SUPABASE_URL", fix);
  add(has("SUPABASE_SERVICE_ROLE_KEY"), "Has setting SUPABASE_SERVICE_ROLE_KEY", "Copy it from Supabase → Project Settings → API keys (service_role / secret). " + fix);
  if (supa.on()) {
    const r = await supa.rest("products?select=id,stock");
    add(r.ok && Array.isArray(r.data), "Database answers" + (r.ok && Array.isArray(r.data) ? ` (${r.data.length} products, ${r.data.filter((x) => x.stock > 0).length} in stock)` : ""),
      "Check SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are copied exactly from the same Supabase project.");
  }
  { const ae = (globalThis.window && globalThis.window.STORE_CONFIG && globalThis.window.STORE_CONFIG.adminEmail) || env("ADMIN_EMAIL");
    add(!!ae, "Admin page login goes to " + (ae ? ae.replace(/^(.).*(@.*)$/, "$1***$2") : "(no admin email)"), "Set adminEmail in config.js."); }

  const url = mailService() ? "" : emailScriptUrl();
  if (url) {
    add(/^https:\/\/script\.google\.com\/macros\/s\/[^/]+\/exec$/.test(url), "EMAIL_SCRIPT_URL looks like a Google Web app URL (…/exec)",
      "It should start with https://script.google.com/macros/s/ and end with /exec – copy it again from Deploy → Manage deployments.");
  }

  // 2. Google Apps Script
  if (url && emailToken()) {
    let reply = null, text = "";
    try {
      const r = await fetch(url, {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "ping", token: emailToken() }), redirect: "follow"
      });
      text = await r.text();
      try { reply = JSON.parse(text); } catch (e) { reply = null; }
    } catch (e) { text = String(e); }

    if (!reply) {
      add(false, "Google script answers", /accounts\.google|ServiceLogin|sign in/i.test(text)
        ? "Google asked for a login – in Apps Script go to Deploy → Manage deployments → ✏️ and set 'Who has access' to Anyone, then Deploy."
        : "No answer from the script – check the URL, and that you clicked Deploy (not just Save).");
    } else {
      add(true, "Google script answers");
      if (!reply.version) {
        add(false, "Google script is the latest version",
          "The OLD script is still running. Paste the new code, put your TOKEN back, Save, then Deploy → Manage deployments → ✏️ → Version: New version → Deploy.");
      } else {
        add(reply.version >= 3, "Google script is the latest version (v" + reply.version + ")",
          "Paste the newest google-apps-script.gs, put your TOKEN and email back, Save, run setupAdmin once, then Deploy → Manage deployments → ✏️ → New version → Deploy.");
        add(reply.ok === true, "Secret phrase matches (script TOKEN = EMAIL_TOKEN)",
          "The TOKEN line in the script and EMAIL_TOKEN in Cloudflare must be exactly the same (no spaces, same capitals). Fix one, then redeploy that side.");
        if (reply.ok) add(reply.quota > 0, "Gmail can still send emails today (" + reply.quota + " left)", "Daily Gmail limit reached – emails resume tomorrow.");
      }
    }
  }

  // 3. Flutterwave secret key
  if (has("FLW_SECRET_KEY")) {
    const key = env("FLW_SECRET_KEY");
    add(/^FLWSECK(_TEST)?-/.test(key), "FLW_SECRET_KEY looks like a Flutterwave secret key", "It should start with FLWSECK_TEST- (test) or FLWSECK- (live). Don't use the public or encryption key.");
    try {
      const r = await fetch("https://api.flutterwave.com/v3/transactions/verify_by_reference?tx_ref=setup-check", { headers: { Authorization: "Bearer " + key } });
      add(r.status !== 401, "Flutterwave accepts the secret key", "Flutterwave rejected the key – copy the Secret key again from Settings → API Keys.");
    } catch (e) {
      add(false, "Flutterwave accepts the secret key", "Could not reach Flutterwave right now – try again in a minute.");
    }
  }

  // 3b. Bachs
  if (has("BACHS_SECRET_KEY")) {
    const key = env("BACHS_SECRET_KEY");
    add(/^sk_/.test(key), "BACHS_SECRET_KEY looks like a Bachs secret key (" + (/^sk_sandbox/.test(key) ? "sandbox / test" : "live") + ")",
      "It should start with sk_sandbox_ (test) or sk_ (live). Don't paste the public key or the webhook secret here.");
    add(has("BACHS_WEBHOOK_SECRET") && /^whsec_/.test(env("BACHS_WEBHOOK_SECRET")), "BACHS_WEBHOOK_SECRET is set",
      "In Bachs → Developer → Webhooks, add https://<your-site>/api/bachs-webhook, then copy its signing secret (whsec_…) into BACHS_WEBHOOK_SECRET.");
  }

  // 4. Site files
  let siteConfig = {};
  try {
    const { config, products, source } = await loadSite(new URL(req.url).origin);
    siteConfig = config;
    add(products.length > 0, `Prices &amp; settings load (${products.length} products, from ${source === "admin" ? "the admin page" : source === "sheet" ? "the products sheet" : "the built-in list"})`);
    if (config.paymentProvider === "bachs") add(has("BACHS_SECRET_KEY"), "Payments: Bachs is switched on and BACHS_SECRET_KEY is set", "Add BACHS_SECRET_KEY in Cloudflare → Settings → Variables and Secrets.");
    else add(/^FLWPUBK/.test((config.flutterwave && config.flutterwave.publicKey) || ""), "Flutterwave public key is on the website");
  } catch (e) {
    add(false, "Prices &amp; settings load", "Could not read config.js / products.js. Send a screenshot of this line to your developer. Details: "
      + String(e && e.message).replace(/[<>&]/g, "").slice(0, 400));
  }

  const allOk = rows.every((r) => r.ok);
  const testResult = await testEmail(req, siteConfig);
  const html = `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Setup check</title><style>
body{font-family:system-ui,Arial,sans-serif;background:#140a12;color:#f6e9f1;margin:0;padding:20px 16px}
.box{max-width:640px;margin:0 auto}h1{font-size:1.4rem}.row{background:#2a1526;border:1px solid #3d2238;border-radius:12px;padding:12px 14px;margin:10px 0}
.ok{color:#5fe39a}.bad{color:#ff8a8a}.help{color:#e8c07a;font-size:.92rem;margin-top:6px}.sum{padding:14px;border-radius:12px;font-weight:600}
</style></head><body><div class="box"><h1>Preshy Emporium – setup check</h1>
<div class="sum" style="background:${allOk ? "#1e5e3a" : "#5e1e2a"}">${allOk ? "✅ Everything is set up correctly." : "⚠️ Something needs fixing – see the red lines below (fix the first one first)."}</div>
${rows.map((r) => `<div class="row"><span class="${r.ok ? "ok" : "bad"}">${r.ok ? "✅" : "❌"}</span> ${r.label}${!r.ok && r.help ? `<div class="help">${r.help}</div>` : ""}</div>`).join("")}
<h2 style="font-size:1.1rem;margin-top:28px">Send a test email</h2>
${testResult}
<form method="POST" class="row" style="display:flex;flex-direction:column;gap:10px">
  <label>Your secret phrase (only if you use the Gmail script – leave empty with Brevo/Resend)<br><input name="phrase" type="password" style="width:100%;padding:10px;border-radius:8px;border:1px solid #3d2238;background:#1e0f1b;color:#f6e9f1"></label>
  <label>Send the test to this email<br><input name="to" type="email" required style="width:100%;padding:10px;border-radius:8px;border:1px solid #3d2238;background:#1e0f1b;color:#f6e9f1"></label>
  <button style="padding:12px;border:0;border-radius:999px;background:#e0457b;color:#fff;font-weight:600;font-size:1rem">Send test email</button>
</form>
<p style="color:#b99aae;font-size:.85rem">Checked ${new Date().toUTCString()}. No secret values are shown on this page.</p></div></body></html>`;
  return new Response(html, { status: 200, headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" } });
};
