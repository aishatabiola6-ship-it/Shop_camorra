/**
 * Preshy Emporium – order sheet + email alerts.
 *
 * Paste this whole file into Extensions -> Apps Script of your Google Sheet.
 * Follow automation/SETUP.md for the exact steps.
 *
 * It does three things:
 *   - saves every order as a row in the "Orders" tab
 *   - emails the shop owner about each new order
 *   - sends customer emails (sign-in codes, welcome / new sign-in, order confirmation)
 *   - stores the product list ("Products" tab) and photos (Google Drive) for the admin page
 * Emails are sent from the Google account that owns this sheet.
 */

// 1) Make up a long secret phrase and put it here AND in Netlify as SHEET_TOKEN.
const TOKEN = "PASTE-YOUR-SECRET-PHRASE-HERE";

// 2) Where new-order emails go.
const OWNER_EMAIL = "egwuenuprecious18@gmail.com";

const SCRIPT_VERSION = 3;

// Name customers see as the sender of emails.
const STORE_NAME = "Preshy Emporium";

const SHEET_NAME = "Orders";
const HEADERS = ["Date", "Order ref", "Status", "Amount paid (₦)", "Order total (₦)", "Items",
  "Customer name", "WhatsApp", "Reply on WhatsApp", "Delivery address", "Note", "Email",
  "Flutterwave ID", "Payment verified"];
const KEYS = [null, "ref", "status", "amount", "expected", "items",
  "name", "whatsapp", "waLink", "address", "note", "email",
  "flwId", "verified"];

function doPost(e) {
  let d;
  try { d = JSON.parse(e.postData.contents); } catch (err) { return out({ ok: false, error: "bad json" }); }
  if (!d || String(d.token || "").trim() !== String(TOKEN).trim()) {
    return out({ ok: false, error: "unauthorized", version: SCRIPT_VERSION });
  }

  // Used by the website's setup checker.
  if (d.action === "ping") {
    return out({ ok: true, version: SCRIPT_VERSION, quota: MailApp.getRemainingDailyQuota() });
  }

  // Customer emails (sign-in code, welcome / new sign-in, order confirmation) built by the website.
  if (d.action === "email") {
    if (!d.to || !d.subject) return out({ ok: false, error: "missing to/subject" });
    MailApp.sendEmail({
      to: String(d.to),
      subject: String(d.subject),
      body: String(d.text || ""),
      htmlBody: d.html ? String(d.html) : undefined,
      name: STORE_NAME,
      replyTo: OWNER_EMAIL
    });
    return out({ ok: true });
  }

  // Admin page: products, orders, photos.
  if (d.action && ADMIN_ACTIONS[d.action]) {
    const lock = LockService.getScriptLock();
    lock.waitLock(20000);
    try { return out(ADMIN_ACTIONS[d.action](d)); }
    catch (err) { return out({ ok: false, error: String(err && err.message || err) }); }
    finally { lock.releaseLock(); }
  }

  if (!d.ref) return out({ ok: false, error: "missing ref" });

  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const sh = getSheet();
    const last = sh.getLastRow();
    const refs = last > 1 ? sh.getRange(2, 2, last - 1, 1).getValues().map(r => String(r[0])) : [];
    const idx = refs.indexOf(String(d.ref));

    if (idx === -1) {
      sh.appendRow(HEADERS.map((h, i) => (i === 0 ? new Date() : cell(KEYS[i], d[KEYS[i]]))));
    } else {
      const row = idx + 2;
      const range = sh.getRange(row, 1, 1, HEADERS.length);
      const cur = range.getValues()[0];
      KEYS.forEach((k, i) => {
        if (!k) return;
        const v = cell(k, d[k]);
        if (v === "") return;                       // never wipe existing info
        if (d.onlyFillEmpty && cur[i] !== "") return; // webhook only fills gaps
        cur[i] = v;
      });
      range.setValues([cur]);
    }
  } finally {
    lock.releaseLock();
  }

  if (d.notify) {
    const ok = d.verified === true;
    const subject = (ok ? "✅ New paid order " : "⚠️ Order to check ") + d.ref + " – " + (d.name || "");
    const body = [
      ok ? "A new order has been PAID and verified with Flutterwave." :
           "An order came in but the payment could NOT be verified automatically. Check Flutterwave before sending.",
      "",
      "Status: " + (d.status || ""),
      "Order ref: " + d.ref,
      "Amount paid: ₦" + (d.amount || "?") + "   (order total ₦" + (d.expected || "?") + ")",
      "",
      "Items:", d.items || "", "",
      "Name: " + (d.name || ""),
      "WhatsApp: " + (d.whatsapp || ""),
      "Address: " + (d.address || ""),
      d.note ? "Note: " + d.note : "",
      "",
      "Message the customer about the delivery date and fee:",
      d.waLink || "",
      "",
      "All orders: " + SpreadsheetApp.getActiveSpreadsheet().getUrl()
    ].join("\n");
    MailApp.sendEmail(OWNER_EMAIL, subject, body);
  }
  return out({ ok: true });
}

function getSheet() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(SHEET_NAME);
  if (!sh) sh = ss.insertSheet(SHEET_NAME);
  if (sh.getLastRow() === 0) {
    sh.appendRow(HEADERS);
    sh.getRange(1, 1, 1, HEADERS.length).setFontWeight("bold");
    sh.setFrozenRows(1);
  }
  return sh;
}

function val(v) {
  if (v === true) return "Yes";
  if (v === false) return "No";
  return v == null ? "" : String(v);
}

// Keep phone numbers as text so Sheets doesn't drop the leading 0.
function cell(key, v) {
  const s = val(v);
  return key === "whatsapp" && s ? "'" + s : s;
}

function out(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

/** Run this once from the editor to create the Orders tab and approve email permission. */
function setup() {
  getSheet();
  MailApp.getRemainingDailyQuota();
}

/* ======================= Admin page helpers (products, orders, photos) ======================= */

const PRODUCTS_SHEET = "Products";
const PRODUCT_HEADERS = ["id", "name", "category", "price", "in_stock", "option_name", "options",
  "description", "features", "how_it_works", "note", "photos"];
const PHOTO_FOLDER = "Preshy Emporium Photos";

function productsSheet() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(PRODUCTS_SHEET);
  if (!sh) sh = ss.insertSheet(PRODUCTS_SHEET);
  if (sh.getLastRow() === 0) {
    sh.appendRow(PRODUCT_HEADERS);
    sh.getRange(1, 1, 1, PRODUCT_HEADERS.length).setFontWeight("bold");
    sh.setFrozenRows(1);
  }
  return sh;
}

function readTable(sh) {
  const lr = sh.getLastRow(), lc = sh.getLastColumn();
  if (lr < 1 || lc < 1) return { head: [], rows: [] };
  const v = sh.getRange(1, 1, lr, lc).getDisplayValues();
  return { head: v[0], rows: v.slice(1) };
}

const norm = (h) => String(h).trim().toLowerCase().replace(/[^a-z]+/g, "_").replace(/^_|_$/g, "");
// Stop text that starts with = + @ from being treated as a formula.
const safeCell = (v) => { v = v == null ? "" : v; return typeof v === "string" && /^[=+@]/.test(v) ? "'" + v : v; };

function productRowFor(head, p, current) {
  return head.map((h, i) => {
    const k = norm(h);
    if (Object.prototype.hasOwnProperty.call(p, k)) return safeCell(p[k]);
    return current ? current[i] : "";
  });
}

const ADMIN_ACTIONS = {
  products_list: function () {
    const t = readTable(productsSheet());
    return { ok: true, head: t.head, rows: t.rows };
  },

  products_save: function (d) {
    const p = d.product || {};
    if (!p.id || !p.name) return { ok: false, error: "missing id/name" };
    const sh = productsSheet();
    const head = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0];
    PRODUCT_HEADERS.forEach((h) => { if (head.map(norm).indexOf(h) === -1) { head.push(h); sh.getRange(1, head.length).setValue(h); } });
    const idCol = head.map(norm).indexOf("id");
    const lr = sh.getLastRow();
    const ids = lr > 1 ? sh.getRange(2, idCol + 1, lr - 1, 1).getDisplayValues().map((r) => r[0]) : [];
    const idx = ids.indexOf(String(p.id));
    if (idx === -1) {
      const row = productRowFor(head, p, null);
      if (d.position === "top" && lr > 1) { sh.insertRowBefore(2); sh.getRange(2, 1, 1, head.length).setValues([row]); }
      else sh.appendRow(row);
    } else {
      const range = sh.getRange(idx + 2, 1, 1, head.length);
      range.setValues([productRowFor(head, p, range.getValues()[0])]);
    }
    return { ok: true, id: p.id, created: idx === -1 };
  },

  products_delete: function (d) {
    const sh = productsSheet();
    const head = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(norm);
    const idCol = head.indexOf("id");
    const lr = sh.getLastRow();
    const ids = lr > 1 ? sh.getRange(2, idCol + 1, lr - 1, 1).getDisplayValues().map((r) => r[0]) : [];
    const idx = ids.indexOf(String(d.id));
    if (idx === -1) return { ok: false, error: "not found" };
    sh.deleteRow(idx + 2);
    return { ok: true };
  },

  // First-time import of the website's built-in products (only when the tab is empty).
  products_replace: function (d) {
    const sh = productsSheet();
    if (sh.getLastRow() > 1 && !d.force) return { ok: false, error: "products_exist" };
    const rows = (d.rows || []).map((p) => productRowFor(PRODUCT_HEADERS, p, null));
    if (sh.getLastRow() > 1) sh.getRange(2, 1, sh.getLastRow() - 1, sh.getLastColumn()).clearContent();
    if (rows.length) sh.getRange(2, 1, rows.length, PRODUCT_HEADERS.length).setValues(rows);
    return { ok: true, count: rows.length };
  },

  orders_list: function () {
    const t = readTable(getSheet());
    return { ok: true, head: t.head, rows: t.rows.slice(-300) };
  },

  orders_update: function (d) {
    const sh = getSheet();
    const lr = sh.getLastRow();
    const refs = lr > 1 ? sh.getRange(2, 2, lr - 1, 1).getDisplayValues().map((r) => r[0]) : [];
    const idx = refs.indexOf(String(d.ref));
    if (idx === -1) return { ok: false, error: "order not found" };
    sh.getRange(idx + 2, 3).setValue(safeCell(String(d.status || "")));
    return { ok: true };
  },

  // Saves a photo in Google Drive ("Preshy Emporium Photos") and returns a link the website can show.
  photo_upload: function (d) {
    if (!d.data) return { ok: false, error: "no photo" };
    const folders = DriveApp.getFoldersByName(PHOTO_FOLDER);
    const folder = folders.hasNext() ? folders.next() : DriveApp.createFolder(PHOTO_FOLDER);
    const name = String(d.name || "photo").replace(/[^\w.-]+/g, "-").slice(0, 60) + "-" + Date.now() + ".jpg";
    const blob = Utilities.newBlob(Utilities.base64Decode(d.data), d.mime || "image/jpeg", name);
    const file = folder.createFile(blob);
    file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
    return { ok: true, id: file.getId(), url: "https://lh3.googleusercontent.com/d/" + file.getId() };
  }
};

/** Run this once after updating the script, to approve Google Drive access for photo uploads. */
function setupAdmin() {
  productsSheet();
  const f = DriveApp.getFoldersByName(PHOTO_FOLDER);
  if (!f.hasNext()) DriveApp.createFolder(PHOTO_FOLDER);
}

