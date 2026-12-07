/**
 * Preshy Emporium – email sender (no spreadsheet).
 *
 * Every email the website sends (sign-in codes, welcome, order confirmations, new-order alerts,
 * admin login codes) goes out from the Gmail account that owns this script – use the admin's
 * Gmail: egwuenuprecious18@gmail.com.
 *
 * Setup (signed in as the admin Gmail):
 *   1. Go to script.google.com → New project → paste this whole file.
 *   2. Change TOKEN below to a long secret phrase. Put the same phrase in Cloudflare as EMAIL_TOKEN.
 *   3. Save, choose "setup" in the toolbar, click Run and allow Gmail access.
 *   4. Deploy → New deployment → ⚙ → Web app → Execute as: Me, Who has access: Anyone → Deploy.
 *   5. Copy the Web app URL (ends in /exec) into Cloudflare as EMAIL_SCRIPT_URL.
 */

const TOKEN = "PASTE-YOUR-SECRET-PHRASE-HERE";
const STORE_NAME = "Preshy Emporium";
const SCRIPT_VERSION = 4;

function doPost(e) {
  let d;
  try { d = JSON.parse(e.postData.contents); } catch (err) { return out({ ok: false, error: "bad json" }); }
  if (!d || String(d.token || "").trim() !== String(TOKEN).trim()) {
    return out({ ok: false, error: "unauthorized", version: SCRIPT_VERSION });
  }
  if (d.action === "ping") {
    return out({ ok: true, version: SCRIPT_VERSION, quota: MailApp.getRemainingDailyQuota(), from: Session.getEffectiveUser().getEmail() });
  }
  if (d.action === "email") {
    if (!d.to || !d.subject) return out({ ok: false, error: "missing to/subject" });
    MailApp.sendEmail({
      to: String(d.to),
      subject: String(d.subject),
      body: String(d.text || ""),
      htmlBody: d.html ? String(d.html) : undefined,
      name: STORE_NAME
    });
    return out({ ok: true });
  }
  return out({ ok: false, error: "unknown action" });
}

function out(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

/** Run once from the editor to approve sending email. */
function setup() {
  MailApp.getRemainingDailyQuota();
}
