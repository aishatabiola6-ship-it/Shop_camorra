(() => {
"use strict";
const $ = id => document.getElementById(id);
const CFG = window.BLOOM_CONFIG || {};
const PREVIEW = !(CFG.SUPABASE_URL && CFG.SUPABASE_ANON_KEY);
const LIB_MISSING = !PREVIEW && !window.supabase; // sign-in library didn't load (offline or blocked)

// ---------- constants ----------
const DAY = 86400000;
let LUTEAL = 14; // replaced by the person's own luteal length once Bloom has detected ovulation
const FLOWS = [["none", "None"], ["spotting", "Spotting"], ["light", "Light"], ["medium", "Medium"], ["heavy", "Heavy"]];
const SYMPTOMS = ["Cramps", "Headache", "Bloating", "Tender breasts", "Acne", "Fatigue", "Backache", "Nausea", "Cravings", "Trouble sleeping"];
const MOODS = ["Calm", "Happy", "Energetic", "Irritable", "Anxious", "Low", "Sensitive"];
const GOALS = [
  ["track", "Track my period", "Know when it's coming and spot patterns."],
  ["conceive", "Get pregnant", "Find my most fertile days to try."],
  ["avoid", "Avoid pregnancy", "Understand my fertile days. Bloom isn't birth control on its own."],
  ["understand", "Understand my body", "Connect symptoms and moods to my cycle."],
];
const BIRTH_CONTROL = [
  ["none", "None"], ["condoms", "Condoms or other barrier"], ["pill", "The pill"], ["hormonal_iud", "Hormonal IUD"],
  ["copper_iud", "Copper IUD"], ["implant", "Implant"], ["injection", "Injection"], ["ring_patch", "Ring or patch"], ["other", "Other"],
];
const HORMONAL = new Set(["pill", "hormonal_iud", "implant", "injection", "ring_patch"]);
const CONDITIONS = [
  ["pcos", "PCOS"], ["endometriosis", "Endometriosis"], ["thyroid", "Thyroid condition"], ["fibroids", "Fibroids"],
  ["breastfeeding", "Breastfeeding"], ["perimenopause", "Perimenopause"],
];
const BACKGROUNDS = [
  ["auto", "Petal", "Lilac by day, plum at night", "linear-gradient(135deg,#f3e3ef,#e6e1f6 50%,#2a1830 50%,#241d45)"],
  ["blush", "Blush", "Soft rose pink", "linear-gradient(165deg,#fde3ea,#fbeff2 45%,#f3ecfa)"],
  ["sage", "Sage", "Calm muted green", "linear-gradient(165deg,#dfece1,#eef3ee 50%,#f3f1ea)"],
  ["ocean", "Ocean", "Cool pale blue", "linear-gradient(165deg,#dbe7f5,#edf2f8 50%,#f1edf9)"],
  ["sunset", "Sunset", "Warm peach to rose", "linear-gradient(165deg,#fdddcc,#fbe6e4 45%,#f6dcea)"],
  ["midnight", "Midnight", "Always dark", "radial-gradient(circle at 20% 0%,#3a1a33,transparent 60%),radial-gradient(circle at 100% 0%,#241d45,transparent 60%),#16111a"],
];
const remDefaults = () => ({ period: true, periodDays: 2, check: true, fertile: true, ovulation: false, lhTest: false, loveNote: true, time: "09:00", discreet: true });
const MUCUS = [["dry", "Dry"], ["sticky", "Sticky"], ["creamy", "Creamy"], ["watery", "Watery"], ["eggwhite", "Egg white"]];

// ---------- dates (UTC-normalised YYYY-MM-DD keys) ----------
const fromKey = k => new Date(k + "T00:00:00Z");
const toKey = d => d.toISOString().slice(0, 10);
const todayKey = () => { const n = new Date(); return toKey(new Date(Date.UTC(n.getFullYear(), n.getMonth(), n.getDate()))); };
const addDays = (k, n) => toKey(new Date(fromKey(k).getTime() + n * DAY));
const diff = (a, b) => Math.round((fromKey(a) - fromKey(b)) / DAY);
const fmt = (k, o) => fromKey(k).toLocaleDateString(undefined, Object.assign({ timeZone: "UTC" }, o));
const short = k => fmt(k, { month: "short", day: "numeric" });
const today = todayKey();

// ---------- small helpers ----------
function toast(msg) { const t = $("toast"); t.textContent = msg; t.classList.add("show"); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove("show"), msg.length > 60 ? 4200 : 2600); }
function el(tag, props, ...kids) { const e = document.createElement(tag); if (props) for (const [k, v] of Object.entries(props)) { if (k === "class") e.className = v; else if (k === "text") e.textContent = v; else if (k.startsWith("on")) e.addEventListener(k.slice(2), v); else if (v !== undefined && v !== null && v !== false) e.setAttribute(k, v === true ? "" : v); } for (const c of kids) if (c != null) e.append(c); return e; }
function showError(id, msg) { const e = $(id); e.textContent = msg || ""; e.hidden = !msg; }
function show(screen) { for (const s of ["welcome", "auth", "setup", "prep", "app"]) $(s).hidden = s !== screen; window.scrollTo(0, 0); }
function applyTheme(t) { document.documentElement.dataset.bg = BACKGROUNDS.some(b => b[0] === t) ? t : "auto"; try { localStorage.setItem("bloom-theme", document.documentElement.dataset.bg); } catch {} }
try { const t = localStorage.getItem("bloom-theme"); if (t) applyTheme(t); } catch {}

// =====================================================================
// Backends: Supabase (real) and Preview (this browser only, clearly labelled)
// =====================================================================
const Backend = PREVIEW ? previewBackend() : LIB_MISSING ? offlineBackend() : supabaseBackend();

function offlineBackend() {
  const fail = async () => { throw new Error("Bloom can't reach the sign-in server. Check your connection, then refresh the page."); };
  return { session: async () => null, onAuth() {}, email: () => null, uid: () => null, sendCode: fail, verify: fail, oauth: fail, signInPassword: fail, setPassword: fail, savePush: fail, deletePush: async () => {}, testPush: fail, isAdmin: async () => false, signOut: async () => {},
    loadProfile: fail, saveProfile: fail, loadDays: fail, saveDay: fail, deleteAccount: fail, userMeta: () => ({}) };
}

function supabaseBackend() {
  const sb = window.supabase.createClient(CFG.SUPABASE_URL, CFG.SUPABASE_ANON_KEY, { auth: { persistSession: true, detectSessionInUrl: true, flowType: "implicit" } });
  let user = null;
  return {
    async session() { const { data } = await sb.auth.getSession(); user = data.session ? data.session.user : null; return user; },
    onAuth(fn) { sb.auth.onAuthStateChange((_e, s) => { user = s ? s.user : null; fn(user); }); },
    email() { return user && user.email; },
    uid() { return user && user.id; },
    async sendCode(email, create, name) {
      const { error } = await sb.auth.signInWithOtp({ email, options: { shouldCreateUser: create, data: create && name ? { name } : undefined } });
      if (error) throw error;
    },
    async verify(email, token) {
      const { data, error } = await sb.auth.verifyOtp({ email, token, type: "email" });
      if (error) throw error; user = data.user; return user;
    },
    async signInPassword(email, password) {
      const { data, error } = await sb.auth.signInWithPassword({ email, password });
      if (error) throw error; user = data.user; return user;
    },
    async setPassword(password) { const { error } = await sb.auth.updateUser({ password }); if (error) throw error; },
    async oauth(provider) {
      const { error } = await sb.auth.signInWithOAuth({ provider, options: { redirectTo: location.origin + location.pathname } });
      if (error) throw error;
    },
    async signOut() { await sb.auth.signOut(); user = null; },
    async loadProfile() {
      const { data, error } = await sb.from("profiles").select("*").eq("id", user.id).maybeSingle();
      if (error) throw error;
      return data;
    },
    async saveProfile(p) {
      const { error } = await sb.from("profiles").upsert(Object.assign({ id: user.id, updated_at: new Date().toISOString() }, p));
      if (error) throw error;
    },
    async loadDays() {
      const { data, error } = await sb.from("day_logs").select("day,flow,symptoms,mood,note,bbt,mucus,lh,sex,preg_test").eq("user_id", user.id).order("day");
      if (error) throw error;
      return data || [];
    },
    async saveDay(day, e) {
      if (!e) { const { error } = await sb.from("day_logs").delete().eq("user_id", user.id).eq("day", day); if (error) throw error; return; }
      const { error } = await sb.from("day_logs").upsert({ user_id: user.id, day, flow: e.flow || null, symptoms: e.symptoms || [], mood: e.mood || null, note: e.note || null, bbt: e.bbt ?? null, mucus: e.mucus || null, lh: e.lh || null, sex: e.sex || null, preg_test: e.preg_test || null, updated_at: new Date().toISOString() });
      if (error) throw error;
    },
    async deleteAccount() { const { error } = await sb.rpc("delete_my_account"); if (error) throw error; await sb.auth.signOut(); },
    async savePush(sub, tz) {
      const j = sub.toJSON();
      const { error } = await sb.rpc("claim_push_subscription", { p_endpoint: j.endpoint, p_p256dh: j.keys.p256dh, p_auth: j.keys.auth, p_tz: tz });
      if (error) throw error;
    },
    async deletePush(endpoint) { await sb.from("push_subscriptions").delete().eq("endpoint", endpoint); },
    async isAdmin() { const { data, error } = await sb.rpc("bloom_is_admin"); return !error && data === true; },
    async testPush() {
      const { data } = await sb.auth.getSession();
      const res = await fetch(CFG.SUPABASE_URL + "/functions/v1/bloom-reminders", { method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + (data.session && data.session.access_token), apikey: CFG.SUPABASE_ANON_KEY }, body: "{}" });
      const out = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(out.error || "The test notification couldn't be sent.");
      return out;
    },
    userMeta() { return (user && user.user_metadata) || {}; },
  };
}

function previewBackend() {
  const K = "bloom-preview";
  const read = () => { try { return JSON.parse(localStorage.getItem(K)) || {}; } catch { return {}; } };
  const write = s => { try { localStorage.setItem(K, JSON.stringify(s)); } catch {} };
  let st = read(), pendingName = "";
  return {
    async session() { return st.user || null; },
    onAuth() {},
    email() { return st.user && st.user.email; },
    uid() { return st.user && st.user.id; },
    async sendCode(email, create, name) {
      const exists = st.accounts && st.accounts[email];
      if (!create && !exists) { const e = new Error("Signups not allowed for otp"); e.code = "otp_disabled"; throw e; }
      pendingName = name || "";
    },
    async verify(email, token) {
      if (!/^\d{6}$/.test(token)) { const e = new Error("Token has expired or is invalid"); throw e; }
      st.accounts = st.accounts || {};
      st.accounts[email] = st.accounts[email] || { profile: null, days: {}, name: pendingName };
      st.user = { email, id: email, user_metadata: { name: st.accounts[email].name } }; write(st); return st.user;
    },
    async oauth(provider) { const e = new Error(provider + " sign-in isn't available in preview mode."); e.code = "preview"; throw e; },
    async signInPassword(email, password) { const acc = st.accounts && st.accounts[email]; if (!acc || acc.password !== password) throw new Error("Invalid login credentials"); st.user = { email, id: email, user_metadata: { name: acc.name } }; write(st); return st.user; },
    async setPassword(password) { st.accounts[st.user.email].password = password; write(st); },
    async savePush() {}, async deletePush() {}, async testPush() { return { sent: 0 }; }, async isAdmin() { return false; },
    async signOut() { st.user = null; write(st); },
    async loadProfile() { return st.accounts[st.user.email].profile; },
    async saveProfile(p) { const a = st.accounts[st.user.email]; a.profile = Object.assign(a.profile || {}, p); write(st); },
    async loadDays() { return Object.entries(st.accounts[st.user.email].days).map(([day, e]) => Object.assign({ day }, e)); },
    async saveDay(day, e) { const a = st.accounts[st.user.email]; if (e) a.days[day] = e; else delete a.days[day]; write(st); },
    async deleteAccount() { delete st.accounts[st.user.email]; st.user = null; write(st); },
    userMeta() { return (st.user && st.user.user_metadata) || {}; },
  };
}

// =====================================================================
// 1. Splash
// =====================================================================
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
const splashDone = new Promise(r => setTimeout(r, reduced ? 300 : 1900));
function hideSplash() { const s = $("splash"); s.classList.add("gone"); setTimeout(() => s.remove(), 600); }

// =====================================================================
// 1b. Welcome: get started, or sign in
// =====================================================================
$("getStarted").addEventListener("click", () => startSetup(false));
$("authToSignin").addEventListener("click", () => { setAuthMode("signin"); $("authPass").focus(); });
$("haveAccount").addEventListener("click", () => { setAuthMode("signin"); $("authCode").hidden = true; $("authStart").hidden = false; show("auth"); });

// =====================================================================
// 2. Sign in / create account
// =====================================================================
let authMode = "create", pendingEmail = "", pendingName = "", resendAt = 0, sdraft = null;
function setAuthMode(m) {
  authMode = m;
  $("tabCreate").setAttribute("aria-selected", m === "create"); $("tabSignin").setAttribute("aria-selected", m === "signin");
  $("authTitle").textContent = m === "create" ? "Keep your cycle private" : "Welcome back";
  $("authSub").textContent = m === "create" ? "Create your account so only you can see your cycle, on any device." : "Sign in to see your cycle.";
  $("authArt").hidden = m !== "create";
  const knownName = sdraft && sdraft.name;
  if (knownName && !$("authName").value) $("authName").value = sdraft.name;
  $("nameField").hidden = m !== "create" || !!knownName;
  $("passField").hidden = m !== "signin"; $("codeInstead").hidden = m !== "signin";
  const fine = document.querySelector("#authStart > p.fine"); if (fine) fine.hidden = m === "signin";
  $("authToSignin").hidden = m === "signin";
  $("consentRow").hidden = m !== "create";
  $("sendCode").textContent = m === "create" ? "Create account" : "Sign in";
  showError("authError", "");
}
$("tabCreate").addEventListener("click", () => setAuthMode("create"));
$("authBack").addEventListener("click", () => {
  if (!$("authSetPass").hidden) { leaveSetPass(); return; }
  if (!$("authCode").hidden) { $("authCode").hidden = true; $("authStart").hidden = false; return; }
  if (authMode === "create" && sdraft && sdraft.goal) { setupStep = SETUP.length - 1; show("setup"); renderSetup(); } else show("welcome");
});
$("tabSignin").addEventListener("click", () => setAuthMode("signin"));
$("previewNote").hidden = !PREVIEW;
// Only show sign-in options that are switched on
$("googleBtn").hidden = !CFG.GOOGLE_ENABLED;
$("appleBtn").hidden = !CFG.APPLE_ENABLED;
document.querySelector("#authStart .social").hidden = !CFG.GOOGLE_ENABLED && !CFG.APPLE_ENABLED;
document.querySelector("#authStart .divider").hidden = !CFG.GOOGLE_ENABLED && !CFG.APPLE_ENABLED;

function authErrorText(e) {
  const m = (e && (e.message || "")).toLowerCase();
  if (m.includes("invalid login credentials")) return "Wrong email or password. If you haven't set a password yet, tap “Email me a code” below.";
  if (m.includes("email not confirmed")) return "Confirm your email first: tap “Email me a code” below.";
  if (m.includes("password should be") || m.includes("weak password")) return "Choose a longer password: at least 8 characters.";
  if (m.includes("same password") || m.includes("should be different")) return "That's already your password.";
  if (m.includes("signups not allowed") || (e && e.code === "otp_disabled")) return "There's no Bloom account with that email. Choose Create account to make one.";
  if (m.includes("rate") || m.includes("security purposes")) return "Too many codes requested. Wait a minute, then try again.";
  if (m.includes("expired") || m.includes("invalid")) return "That code is wrong or has expired. Check the latest email, or send a new code.";
  if (m.includes("provider is not enabled") || m.includes("unsupported provider")) return "This sign-in option isn't switched on yet. Use your email for now.";
  if (m.includes("fetch") || m.includes("network")) return "Bloom can't reach the server. Check your connection and try again.";
  return e && e.message ? e.message : "Something went wrong. Try again.";
}

async function requestCode() {
  const email = $("authEmail").value.trim().toLowerCase();
  const name = $("authName").value.trim();
  if (authMode === "create" && !$("consentBox").checked) { showError("authError", "Tick the box to agree to the Privacy Policy, so Bloom can store your cycle details."); $("consentBox").focus(); return; }
  if (authMode === "create" && !name) { showError("authError", "Enter your first name."); $("authName").focus(); return; }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { showError("authError", "Enter a valid email address, like name@example.com."); $("authEmail").focus(); return; }
  showError("authError", ""); $("sendCode").disabled = true; $("codeInstead").disabled = true;
  if (authMode === "create") $("sendCode").textContent = "Sending…";
  try {
    await Backend.sendCode(email, authMode === "create", name);
    pendingEmail = email; pendingName = name; resendAt = Date.now() + 60000;
    $("codeEmail").textContent = email; $("authStart").hidden = true; $("authCode").hidden = false;
    $("codeInput").value = ""; showError("codeError", ""); $("codeInput").focus(); tickResend();
  } catch (e) { showError("authError", authErrorText(e)); }
  $("sendCode").disabled = false; $("codeInstead").disabled = false;
  $("sendCode").textContent = authMode === "create" ? "Create account" : "Sign in";
}
$("emailForm").addEventListener("submit", async ev => {
  ev.preventDefault();
  if (authMode === "create") return requestCode();
  const email = $("authEmail").value.trim().toLowerCase(), pass = $("authPass").value;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { showError("authError", "Enter a valid email address, like name@example.com."); $("authEmail").focus(); return; }
  if (!pass) { showError("authError", "Enter your password, or tap “Email me a code” below."); $("authPass").focus(); return; }
  showError("authError", ""); $("sendCode").disabled = true; $("sendCode").textContent = "Signing in…";
  try { await Backend.signInPassword(email, pass); $("authPass").value = ""; await afterSignIn(); }
  catch (e) { showError("authError", authErrorText(e)); }
  $("sendCode").disabled = false; $("sendCode").textContent = "Sign in";
});
$("codeInstead").addEventListener("click", requestCode);
$("codeInput").addEventListener("input", e => { e.target.value = e.target.value.replace(/\D/g, "").slice(0, 6); if (e.target.value.length === 6) $("codeForm").requestSubmit(); });
$("codeForm").addEventListener("submit", async ev => {
  ev.preventDefault();
  const code = $("codeInput").value;
  if (!/^\d{6}$/.test(code)) { showError("codeError", "Enter the 6-digit code from the email."); return; }
  $("verifyBtn").disabled = true; $("verifyBtn").textContent = "Checking…";
  holdAuth = true;
  try { await Backend.verify(pendingEmail, code); showSetPass(); }
  catch (e) { holdAuth = false; showError("codeError", authErrorText(e)); }
  $("verifyBtn").disabled = false; $("verifyBtn").textContent = "Verify and continue";
});
// Optional password right after the code, so next time sign-in is instant
let holdAuth = false;
function showSetPass() {
  const reset = authMode === "signin";
  $("setPassTitle").textContent = reset ? "Set a new password?" : "Create a password";
  $("setPassSub").textContent = reset ? "You're signed in. Set a password now so next time you can sign in instantly, without waiting for a code."
    : "Next time you can sign in instantly with your email and password, without waiting for a code.";
  $("newPass1").value = ""; $("newPass2").value = ""; showError("setPassError", "");
  $("authStart").hidden = true; $("authCode").hidden = true; $("authSetPass").hidden = false; $("authArt").hidden = true;
  setTimeout(() => $("newPass1").focus(), 60);
}
async function leaveSetPass() {
  holdAuth = false; $("authSetPass").hidden = true; $("authStart").hidden = false;
  await afterSignIn();
}
$("setPassForm").addEventListener("submit", async ev => {
  ev.preventDefault();
  const p1 = $("newPass1").value, p2 = $("newPass2").value;
  if (p1.length < 8) { showError("setPassError", "Use at least 8 characters."); $("newPass1").focus(); return; }
  if (p1 !== p2) { showError("setPassError", "The two passwords don't match."); $("newPass2").focus(); return; }
  $("setPassBtn").disabled = true; $("setPassBtn").textContent = "Saving…";
  try { await Backend.setPassword(p1); toast("Password saved. Next time, sign in with your email and password."); await leaveSetPass(); }
  catch (e) { showError("setPassError", authErrorText(e)); }
  $("setPassBtn").disabled = false; $("setPassBtn").textContent = "Save password";
});
$("setPassSkip").addEventListener("click", () => leaveSetPass());
$("codeBack").addEventListener("click", () => { $("authCode").hidden = true; $("authStart").hidden = false; });
function tickResend() {
  const b = $("resendBtn"), left = Math.ceil((resendAt - Date.now()) / 1000);
  if (left > 0) { b.disabled = true; b.textContent = `send a new code in ${left}s`; setTimeout(tickResend, 1000); }
  else { b.disabled = false; b.textContent = "send a new code"; }
}
$("resendBtn").addEventListener("click", async () => {
  try { await Backend.sendCode(pendingEmail, authMode === "create", pendingName); resendAt = Date.now() + 60000; tickResend(); toast("New code sent"); }
  catch (e) { showError("codeError", authErrorText(e)); }
});
for (const [id, provider, enabled] of [["googleBtn", "google", CFG.GOOGLE_ENABLED], ["appleBtn", "apple", CFG.APPLE_ENABLED]]) {
  $(id).addEventListener("click", async () => {
    const name = provider === "google" ? "Google" : "Apple";
    if (PREVIEW) { showError("authError", `${name} sign-in works once Bloom is connected to its server. Use your email in preview mode.`); return; }
    if (!enabled) { showError("authError", `${name} sign-in is coming soon. Use your email for now.`); return; }
    try { await Backend.oauth(provider); } catch (e) { showError("authError", authErrorText(e)); }
  });
}

// =====================================================================
// State shared by onboarding and the tracker
// =====================================================================
let profile = null;       // row from profiles
let days = {};            // { "YYYY-MM-DD": {flow, symptoms, mood, note} }

function normProfile(p) {
  p = p || {};
  return {
    name: p.name || "", goal: p.goal || null, birth_year: p.birth_year || null, regularity: p.regularity || null,
    birth_control: p.birth_control || null, conditions: Array.isArray(p.conditions) ? p.conditions : [],
    last_period_start: p.last_period_start || null, cycle_len: p.cycle_len || 28, period_len: p.period_len || 5,
    reminders: Object.assign(remDefaults(), p.reminders || {}), theme: p.theme || "auto", onboarded: !!p.onboarded, temp_unit: p.temp_unit === "F" ? "F" : "C",
  };
}

// ---------- on-device copy, so Bloom opens on a bad signal or offline ----------
const CACHE_KEY = "bloom-cache", PENDING_KEY = "bloom-pending";
let offlineMode = false;
function cacheSave() { try { if (profile) localStorage.setItem(CACHE_KEY, JSON.stringify({ uid: Backend.uid() || (cacheLoad() || {}).uid || null, profile, days, at: Date.now() })); } catch {} }
function cacheLoad() { try { return JSON.parse(localStorage.getItem(CACHE_KEY)) || null; } catch { return null; } }
function cacheClear() { try { localStorage.removeItem(CACHE_KEY); localStorage.removeItem(PENDING_KEY); } catch {} }
const pending = () => { try { return JSON.parse(localStorage.getItem(PENDING_KEY)) || { days: [], profile: false }; } catch { return { days: [], profile: false }; } };
const writePending = p => { try { localStorage.setItem(PENDING_KEY, JSON.stringify(p)); } catch {} };
function markPending(k) { const p = pending(); if (k === "profile") p.profile = true; else if (!p.days.includes(k)) p.days.push(k); writePending(p); }
function clearPending(k) { const p = pending(); if (k === "profile") p.profile = false; else p.days = p.days.filter(d => d !== k); writePending(p); }
const profilePayload = () => ({ name: profile.name, goal: profile.goal, cycle_len: profile.cycle_len, period_len: profile.period_len, reminders: profile.reminders, theme: profile.theme, temp_unit: profile.temp_unit, birth_control: profile.birth_control, regularity: profile.regularity, conditions: profile.conditions, onboarded: true });
async function flushPending() {
  const p = pending();
  for (const k of p.days) { try { await Backend.saveDay(k, days[k] || null); clearPending(k); } catch { return false; } }
  if (p.profile) { try { await Backend.saveProfile(profilePayload()); clearPending("profile"); } catch { return false; } }
  return true;
}
function setOffline(on) {
  offlineMode = on; const bar = $("offlineBar"); if (bar) bar.hidden = !on;
}
function openFromCache(c) {
  profile = normProfile(c.profile); days = c.days || {}; applyTheme(profile.theme);
  setOffline(true); openApp();
}
addEventListener("online", async () => {
  if (!profile) return;
  let user = null; try { user = await Backend.session(); } catch {}
  if (user) { if (offlineMode) await afterSignIn(); else if (await flushPending()) setSave("Synced"); }
  else if (offlineMode) toast("You're back online. Sign in to sync your changes.");
});
addEventListener("offline", () => { if (profile) setOffline(true); });

let signingIn = false;
async function afterSignIn() {
  if (signingIn) return;
  signingIn = true;
  try {
    const [p, rows] = await Promise.all([Backend.loadProfile(), Backend.loadDays()]);
    profile = normProfile(p);
    if (!profile.name) profile.name = Backend.userMeta().name || Backend.userMeta().full_name || Backend.userMeta().given_name || pendingName || "";
    days = {};
    for (const r of rows) {
      const e = {};
      if (r.flow) e.flow = r.flow;
      if (r.symptoms && r.symptoms.length) e.symptoms = r.symptoms;
      if (r.mood) e.mood = r.mood;
      if (r.note) e.note = r.note;
      if (r.bbt != null && r.bbt !== "") e.bbt = Number(r.bbt);
      for (const f of ["mucus", "lh", "sex", "preg_test"]) if (r[f]) e[f] = r[f];
      days[r.day] = e;
    }
    // keep changes made on this phone while offline, then send them
    const c = cacheLoad(), pend = pending();
    if (c && c.uid === Backend.uid()) {
      for (const k of pend.days) { if (c.days && c.days[k]) days[k] = c.days[k]; else delete days[k]; }
      if (pend.profile && c.profile) Object.assign(profile, normProfile(c.profile));
    } else writePending({ days: [], profile: false });
    setOffline(false);
    flushPending();
    applyTheme(profile.theme);
    if (!profile.onboarded) {
      const d = loadDraft();
      if (d && d.goal && d.name) { sdraft = d; await finishSetup(); } else startSetup(true);
    } else { clearDraft(); cacheSave(); openApp(); }
  } catch (e) {
    const c = cacheLoad();
    if (c && c.profile && (!c.uid || c.uid === Backend.uid())) { openFromCache(c); return; }
    show("auth"); $("authCode").hidden = true; $("authStart").hidden = false;
    showError("authError", "Signed in, but Bloom couldn't load your data. " + authErrorText(e));
  } finally { signingIn = false; }
}

// =====================================================================
// 3. Quick setup: four questions, one per screen, before the account
// =====================================================================
let setupStep = 0, setupPostAuth = false, setupMonth = today.slice(0, 7);
const loadDraft = () => { try { return JSON.parse(localStorage.getItem("bloom-draft")) || null; } catch { return null; } };
const saveDraft = () => { try { localStorage.setItem("bloom-draft", JSON.stringify(sdraft)); } catch {} };
const clearDraft = () => { try { localStorage.removeItem("bloom-draft"); } catch {} };
const newDraft = () => ({ goal: null, last: null, unknown: false, cycle: 28, period: 5, conditions: [], noConditions: false, name: "" });
const GOAL_COLORS = { track: "var(--period)", conceive: "var(--fertile)", avoid: "var(--luteal)", understand: "var(--follic)" };
const GOAL_ICON = {
  track: '<path d="M12 3c3 4 6 7.5 6 11a6 6 0 0 1-12 0c0-3.5 3-7 6-11z"/>',
  conceive: '<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/>',
  avoid: '<path d="M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6z"/>',
  understand: '<circle cx="12" cy="12" r="3.2"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M5.6 18.4l2.1-2.1M16.3 7.7l2.1-2.1"/>',
};
function wheel({ label, min, max, value, onChange }) {
  const H = 44, items = [];
  for (let v = min; v <= max; v++) items.push(el("div", { class: "wh-item", "data-v": v, text: String(v) }));
  const list = el("div", { class: "wh-list", tabindex: "0", role: "spinbutton", "aria-label": label, "aria-valuemin": min, "aria-valuemax": max, "aria-valuenow": value },
    el("div", { class: "wh-pad" }), ...items, el("div", { class: "wh-pad" }));
  const mark = () => { items.forEach(i => i.classList.toggle("on", +i.dataset.v === value)); list.setAttribute("aria-valuenow", value); };
  const go = v => list.scrollTo({ top: (v - min) * H, behavior: reduced ? "auto" : "smooth" });
  list.addEventListener("scroll", () => { const v = Math.min(max, Math.max(min, min + Math.round(list.scrollTop / H))); if (v !== value) { value = v; onChange(v); mark(); } });
  list.addEventListener("keydown", e => { if (e.key === "ArrowUp" || e.key === "ArrowDown") { e.preventDefault(); go(Math.min(max, Math.max(min, value + (e.key === "ArrowDown" ? 1 : -1)))); } });
  items.forEach(i => i.addEventListener("click", () => go(+i.dataset.v)));
  requestAnimationFrame(() => { list.scrollTop = (value - min) * H; mark(); });
  return el("div", { class: "wheel" }, el("div", { class: "wh-label", text: label }), el("div", { class: "wh-frame" }, el("div", { class: "wh-sel" }), list));
}
function miniCalendar(box) {
  box.replaceChildren();
  const [y, m] = setupMonth.split("-").map(Number);
  const first = toKey(new Date(Date.UTC(y, m - 1, 1))), start = addDays(first, -fromKey(first).getUTCDay());
  const canNext = setupMonth < today.slice(0, 7), canPrev = setupMonth > addDays(today, -365).slice(0, 7);
  const shift = n => { setupMonth = toKey(new Date(Date.UTC(y, m - 1 + n, 1))).slice(0, 7); miniCalendar(box); };
  box.append(el("div", { class: "mc-head" },
    el("button", { type: "button", class: "icon-btn", "aria-label": "Previous month", disabled: !canPrev, onclick: () => shift(-1) }, "‹"),
    el("strong", { text: fmt(first, { month: "long", year: "numeric" }) }),
    el("button", { type: "button", class: "icon-btn", "aria-label": "Next month", disabled: !canNext, onclick: () => shift(1) }, "›")));
  const g = el("div", { class: "mc-grid" });
  for (const d of ["S", "M", "T", "W", "T", "F", "S"]) g.append(el("span", { class: "mc-dow", text: d }));
  for (let i = 0; i < 42; i++) {
    const k = addDays(start, i);
    if (i >= 35 && k.slice(0, 7) !== setupMonth) break;
    const out = k.slice(0, 7) !== setupMonth, future = k > today;
    g.append(el("button", { type: "button", class: "mc-day" + (out ? " out" : "") + (k === sdraft.last && !sdraft.unknown ? " on" : "") + (k === today ? " today" : ""),
      disabled: future, "aria-label": fmt(k, { weekday: "long", month: "long", day: "numeric" }), "aria-pressed": k === sdraft.last ? "true" : "false",
      onclick: () => { sdraft.last = k; sdraft.unknown = false; showError("setupError", ""); renderSetup(); } }, String(+k.slice(8))));
  }
  box.append(g);
}
const SETUP = [
  { title: () => "What brings you to Bloom?", sub: "We'll shape your home screen around it. You can change this any time.",
    render(b) {
      const o = el("div", { class: "goal-opts" });
      for (const [k, l, d] of GOALS) {
        const ic = el("span", { class: "goal-ic" }); ic.style.setProperty("--c", GOAL_COLORS[k]);
        ic.innerHTML = `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${GOAL_ICON[k]}</svg>`;
        o.append(el("button", { type: "button", class: "goal-opt", "aria-pressed": sdraft.goal === k ? "true" : "false", onclick: () => { sdraft.goal = k; showError("setupError", ""); renderSetup(); } },
          ic, el("span", null, el("strong", { text: l }), el("span", { class: "d", text: d })), el("span", { class: "tick" })));
      }
      b.append(o);
    },
    valid: () => sdraft.goal ? "" : "Choose one to continue." },
  { title: () => "When did your last period start?", sub: "Tap the first day. A rough guess is fine.",
    render(b) {
      const box = el("div", { class: "mini-cal" }); b.append(box); miniCalendar(box);
      b.append(el("button", { type: "button", class: "link-btn center-link" + (sdraft.unknown ? " chosen" : ""), onclick: () => { sdraft.unknown = !sdraft.unknown; if (sdraft.unknown) sdraft.last = null; showError("setupError", ""); renderSetup(); } },
        sdraft.unknown ? "✓ I don't remember. Bloom will learn as you log." : "I don't remember"));
    },
    valid: () => sdraft.last || sdraft.unknown ? "" : "Tap the day your last period started, or choose “I don't remember”." },
  { title: () => "How long is your usual cycle?", sub: "From the first day of one period to the first day of the next. Not sure? Keep the usual.",
    render(b) {
      b.append(el("div", { class: "wheels" },
        wheel({ label: "Cycle length · days", min: 18, max: 50, value: sdraft.cycle, onChange: v => { sdraft.cycle = v; } }),
        wheel({ label: "Period length · days", min: 1, max: 12, value: sdraft.period, onChange: v => { sdraft.period = v; } })));
    },
    valid: () => "" },
  { title: () => "Any of these apply to you?", sub: "Optional. Some conditions make cycles less predictable, so Bloom adjusts its advice. Choose all that apply.",
    render(b) {
      const o = el("div", { class: "cond-opts" });
      const conds = sdraft.conditions || [];
      for (const [k, l] of CONDITIONS) o.append(el("button", { type: "button", class: "cond-opt", "aria-pressed": conds.includes(k) ? "true" : "false",
        onclick: () => { const s = new Set(sdraft.conditions || []); s.has(k) ? s.delete(k) : s.add(k); sdraft.conditions = CONDITIONS.map(c => c[0]).filter(c => s.has(c)); if (sdraft.conditions.length) sdraft.noConditions = false; renderSetup(); } },
        el("span", { text: l }), el("span", { class: "tick" })));
      o.append(el("button", { type: "button", class: "cond-opt none", "aria-pressed": sdraft.noConditions ? "true" : "false",
        onclick: () => { sdraft.noConditions = !sdraft.noConditions; if (sdraft.noConditions) sdraft.conditions = []; renderSetup(); } },
        el("span", { text: "None of these" }), el("span", { class: "tick" })));
      b.append(o);
    },
    valid: () => "" },
  { title: () => "What should we call you?", sub: "Just your first name, so Bloom can greet you.",
    render(b) {
      const inp = el("input", { id: "setupName", maxlength: "60", autocomplete: "given-name", placeholder: "First name", "aria-label": "First name", value: sdraft.name || "" });
      inp.addEventListener("input", () => { sdraft.name = inp.value.trim(); });
      inp.addEventListener("keydown", e => { if (e.key === "Enter") $("setupNext").click(); });
      b.append(el("div", { class: "field" }, inp));
      setTimeout(() => inp.focus(), 60);
    },
    valid: () => sdraft.name ? "" : "Enter your first name." },
];
function startSetup(postAuth) {
  setupPostAuth = !!postAuth;
  sdraft = loadDraft() || newDraft();
  if (postAuth && profile && profile.name && !sdraft.name) sdraft.name = profile.name;
  setupStep = 0; setupMonth = (sdraft.last || today).slice(0, 7);
  show("setup"); renderSetup();
}
function renderSetup() {
  const s = SETUP[setupStep], b = $("setupBody");
  b.replaceChildren(el("h1", { text: s.title() }), el("p", { class: "muted", text: s.sub }));
  s.render(b);
  $("setupBar").style.width = ((setupStep + 1) / SETUP.length * 100) + "%";
  $("setupCount").textContent = `${setupStep + 1} of ${SETUP.length}`;
  $("setupBack").style.visibility = setupStep === 0 && setupPostAuth ? "hidden" : "visible";
  $("setupNext").textContent = setupStep === SETUP.length - 1 ? "Finish" : "Continue";
}
$("setupBack").addEventListener("click", () => { showError("setupError", ""); if (setupStep > 0) { setupStep--; renderSetup(); } else if (!setupPostAuth) show("welcome"); });
$("setupNext").addEventListener("click", () => {
  const err = SETUP[setupStep].valid();
  if (err) { showError("setupError", err); return; }
  showError("setupError", ""); saveDraft();
  if (setupStep < SETUP.length - 1) { setupStep++; renderSetup(); window.scrollTo(0, 0); } else runPrep();
});
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function runPrep() {
  show("prep");
  $("prepTitle").textContent = `Setting things up for you, ${sdraft.name}`;
  const items = [...$("prepList").children];
  items[1].textContent = sdraft.goal === "track" ? "Predicting your next period" : "Predicting your fertile window";
  items.forEach(li => li.classList.remove("done"));
  const arc = $("prepArc"); arc.style.transition = "none"; arc.style.strokeDashoffset = "314.2"; arc.getBoundingClientRect();
  arc.style.transition = `stroke-dashoffset ${reduced ? .3 : 2.6}s ease-in-out`; arc.style.strokeDashoffset = "0";
  for (const li of items) { await sleep(reduced ? 100 : 800); li.classList.add("done"); }
  await sleep(reduced ? 200 : 700);
  let signedIn = setupPostAuth;
  if (!signedIn) { try { signedIn = !!(await Backend.session()); } catch {} }
  if (signedIn) await finishSetup();
  else { $("authName").value = sdraft.name; setAuthMode("create"); $("authCode").hidden = true; $("authStart").hidden = false; show("auth"); }
}
async function finishSetup() {
  const d = sdraft;
  const p = {
    name: d.name, goal: d.goal, last_period_start: d.unknown ? null : d.last, cycle_len: d.cycle, period_len: d.period,
    regularity: "unsure", birth_control: "none", conditions: d.conditions || [],
    reminders: Object.assign(remDefaults(), d.goal === "conceive" ? { fertile: true, ovulation: true, lhTest: true } : {}),
    theme: (profile && profile.theme) || "auto", onboarded: true,
  };
  try {
    await Backend.saveProfile(p);
    profile = normProfile(Object.assign({}, profile || {}, p)); clearDraft(); cacheSave();
    openApp(); toast(`Welcome to Bloom, ${profile.name}`);
  } catch (e) { show("setup"); setupStep = SETUP.length - 1; renderSetup(); showError("setupError", "Bloom couldn't save your answers. " + authErrorText(e)); }
}

function bgPicker(container, current, onPick) {
  container.replaceChildren();
  for (const [key, name, desc, art] of BACKGROUNDS) {
    const sw = el("span", { class: "sw" }, el("i")); sw.style.background = art;
    container.append(el("button", { type: "button", class: "bg-opt", "aria-pressed": current === key ? "true" : "false", "aria-label": `${name} background`,
      onclick: () => { onPick(key); bgPicker(container, key, onPick); } }, sw, el("span", { class: "nm" }, name, el("small", { text: desc }))));
  }
}

// =====================================================================
// 4. Tracker
// =====================================================================
let selected = today, viewMonth = today.slice(0, 7), dismissedAlert = "";
const fertileShown = () => !HORMONAL.has(profile.birth_control);

// Ovulation from body signs, strongest evidence first:
// 1. temperature: 3 days in a row above the previous 6, the third at least 0.2°C higher (confirms it happened)
// 2. a positive ovulation (LH) test: ovulation usually follows within a day
// 3. the last day of egg-white or watery mucus ("peak day")
function detectOvulation(start, end) {
  const ks = Object.keys(days).filter(k => k >= start && k < end).sort();
  const ok = ov => diff(ov, start) >= 6;
  const temps = ks.filter(k => typeof days[k].bbt === "number").map(k => [k, days[k].bbt]);
  for (let i = 6; i + 2 < temps.length; i++) {
    const base = Math.max(...temps.slice(i - 6, i).map(t => t[1]));
    if (temps[i][1] > base && temps[i + 1][1] > base && temps[i + 2][1] >= base + 0.2) {
      const ov = addDays(temps[i][0], -1);
      if (ok(ov)) return { ov, method: "temp", confirmed: true, cover: Math.round((base + 0.05) * 100) / 100 };
    }
  }
  const lh = ks.find(k => days[k].lh === "positive" && ok(addDays(k, 1)));
  if (lh) return { ov: addDays(lh, 1), method: "lh", confirmed: false, lhDay: lh };
  const peak = ks.filter(k => (days[k].mucus === "eggwhite" || days[k].mucus === "watery") && ok(k)).pop();
  if (peak) return { ov: peak, method: "mucus", confirmed: false };
  return null;
}

function analyse() {
  const flowDays = Object.keys(days).filter(k => ["light", "medium", "heavy"].includes(days[k].flow)).sort();
  const runs = [];
  for (const k of flowDays) { const last = runs[runs.length - 1]; if (last && diff(k, last.end) <= 2) last.end = k; else runs.push({ start: k, end: k }); }
  for (const r of runs) { let n = addDays(r.end, 1); while (days[n] && days[n].flow === "spotting") { r.end = n; n = addDays(n, 1); } }
  // the start date given during setup counts as a period until logs cover it
  const lp = profile.last_period_start;
  if (lp && !runs.some(r => Math.abs(diff(r.start, lp)) < 15)) {
    runs.push({ start: lp, end: addDays(lp, Math.min(profile.period_len, diff(today, lp) + 1) - 1), fromSetup: true });
    runs.sort((a, b) => a.start < b.start ? -1 : 1);
  }
  const cycles = [];
  for (let i = 0; i < runs.length - 1; i++) cycles.push({ start: runs[i].start, len: diff(runs[i + 1].start, runs[i].start), plen: diff(runs[i].end, runs[i].start) + 1 });
  const valid = cycles.filter(c => c.len >= 15 && c.len <= 60).slice(-6);
  const avg = a => a.reduce((x, y) => x + y, 0) / a.length;
  const cycleLen = valid.length ? Math.round(avg(valid.map(c => c.len))) : profile.cycle_len;
  const done = runs.filter(r => !r.fromSetup && (r.end < addDays(today, -1) || r !== runs[runs.length - 1])).slice(-6);
  const periodLen = done.length ? Math.max(1, Math.round(avg(done.map(r => diff(r.end, r.start) + 1)))) : profile.period_len;
  const lastStart = runs.length ? runs[runs.length - 1].start : null;

  // ovulation found in each cycle, and the person's own luteal length from finished cycles
  const ovByStart = {};
  if (fertileShown()) runs.forEach((r, i) => {
    const end = runs[i + 1] ? runs[i + 1].start : addDays(today, 1);
    const d = detectOvulation(r.start, end);
    if (d && (!runs[i + 1] || diff(runs[i + 1].start, d.ov) >= 7)) ovByStart[r.start] = d;
  });
  const lutealLens = runs.slice(0, -1).map((r, i) => { const d = ovByStart[r.start]; return d && d.method !== "mucus" ? diff(runs[i + 1].start, d.ov) : null; }).filter(n => n && n >= 9 && n <= 18);
  LUTEAL = lutealLens.length ? Math.round(avg(lutealLens.slice(-6))) : 14;
  const curOv = lastStart ? ovByStart[lastStart] || null : null;

  const pred = new Set(), fertile = new Set(), ovu = new Set(), predStarts = [];
  let nextStart = null, late = 0, curLen = cycleLen;
  if (lastStart) {
    // once ovulation is known this cycle, the next period is about one luteal phase later
    nextStart = curOv ? addDays(curOv.ov, LUTEAL) : addDays(lastStart, cycleLen);
    if (diff(nextStart, lastStart) < 15) nextStart = addDays(lastStart, 15);
    curLen = diff(nextStart, lastStart);
    late = Math.max(0, diff(today, nextStart));
    const mark = (st, ovDate, isCurrent) => {
      ovu.add(ovDate);
      for (let i = -5; i <= 1; i++) fertile.add(addDays(ovDate, i));
      if (!isCurrent) for (let i = 0; i < periodLen; i++) pred.add(addDays(st, i));
    };
    mark(lastStart, curOv ? curOv.ov : addDays(lastStart, curLen - LUTEAL), true);
    let st = late > 0 ? addDays(today, 1) : nextStart;
    for (let i = 0; i < 6; i++) { predStarts.push(st); mark(st, addDays(st, cycleLen - LUTEAL), false); st = addDays(st, cycleLen); }
  }
  const allStarts = runs.map(r => ({ start: r.start, plen: diff(r.end, r.start) + 1 })).concat(predStarts.map(s => ({ start: s, plen: periodLen })));
  const curOvDate = lastStart ? (curOv ? curOv.ov : addDays(lastStart, curLen - LUTEAL)) : null;
  return { runs, cycles, cycleLen, curLen, periodLen, lastStart, nextStart, late, pred, fertile, ovu, predStarts, allStarts, ovByStart, curOv, curOvDate, luteal: LUTEAL, ownLuteal: lutealLens.length > 0, hasOwnAvg: valid.length >= 1 };
}
function phaseFor(day, L, P, ovDay) {
  const ov = ovDay || L - LUTEAL;
  if (day <= P) return "period";
  if (day >= ov - 5 && day <= ov + 1) return day === ov ? "ovulation" : "fertile";
  return day < ov - 5 ? "follicular" : "luteal";
}
function phaseOf(a, k) {
  const s = a.allStarts; let i = -1;
  for (let j = 0; j < s.length; j++) if (s[j].start <= k) i = j; else break;
  if (i < 0) return null;
  const cur = s[i], next = s[i + 1];
  let L = next ? diff(next.start, cur.start) : a.cycleLen;
  if (L > 60 || L < 15) L = a.cycleLen;
  const day = diff(k, cur.start) + 1;
  if (day > L) return null;
  const det = a.ovByStart[cur.start];
  const ovDay = det ? diff(det.ov, cur.start) + 1 : L - LUTEAL;
  let phase = phaseFor(day, L, Math.min(cur.plen, L), ovDay);
  if (!fertileShown() && (phase === "fertile" || phase === "ovulation")) phase = day < ovDay ? "follicular" : "luteal";
  return { day, L, phase, ovDay, detected: det || null };
}

// Chance of pregnancy on a day: body signs first, then the prediction
function fertilityOf(a, k) {
  if (!fertileShown() || !a.lastStart) return null;
  const d = days[k] || {}, prev = days[addDays(k, -1)] || {};
  const po = phaseOf(a, k);
  if (po && po.detected && po.detected.confirmed && diff(k, po.detected.ov) >= 2) return { level: 0, past: true, why: "Your temperature rise confirms ovulation has passed." };
  // still waiting for this cycle's period after a confirmed ovulation
  if (a.curOv && a.curOv.confirmed && k > addDays(a.curOv.ov, 1) && k <= today && !(days[k] && days[k].flow)) return { level: 0, past: true, why: "Your temperature rise confirms ovulation has passed this cycle." + (k >= a.nextStart ? " Your period is due. If it doesn't come, consider a pregnancy test." : "") };
  if (d.lh === "positive") return { level: 3, why: "Your ovulation test is positive. Ovulation is likely in the next 12–36 hours." };
  if (prev.lh === "positive") return { level: 3, why: "You had a positive ovulation test yesterday, so you're likely ovulating around now." };
  if (d.mucus === "eggwhite") return { level: 3, why: "Stretchy, egg-white mucus is the most fertile kind." };
  if (d.mucus === "watery") return { level: 2, why: "Watery mucus usually means ovulation is getting close." };
  if (!po) return null;
  const off = po.day - po.ovDay;
  const basis = po.detected ? "Based on the signs you've logged this cycle." : "Predicted from your cycle history.";
  if (po.phase === "period") return { level: 0, why: "Pregnancy is unlikely during your period. " + basis };
  if (off === 0 || off === -1) return { level: 3, why: "This is your most fertile time. " + basis };
  if (off >= -5 && off <= 1) return { level: 2, why: "You're in your fertile window. " + basis };
  if (off >= -7 && off < -5) return { level: 1, why: "Your fertile window starts soon. " + basis };
  return { level: 0, why: "Pregnancy is unlikely today. " + basis };
}
const LEVELS = ["Low", "Medium", "High", "Peak"];

const PHASE_TEXT = {
  period: ["Period", "Your uterine lining is shedding. Rest, warmth and iron-rich food can help with cramps and fatigue."],
  follicular: ["Follicular phase", "Estrogen is rising as a follicle matures. Many people notice energy and mood lifting."],
  fertile: ["Fertile window", "The days around ovulation when pregnancy is most likely. Cervical fluid often turns clear and stretchy."],
  ovulation: ["Estimated ovulation", "An egg is likely released around today. It's the peak of your fertile window."],
  luteal: ["Luteal phase", "Progesterone rises after ovulation. PMS symptoms like bloating or tender breasts can show up late in this phase."],
  late: ["Period is late", "Cycles vary for many reasons, including stress, travel and illness. Log your period when it starts."],
};
function phaseText(ph) {
  const [n, d] = PHASE_TEXT[ph];
  if (profile.goal === "conceive" && (ph === "fertile" || ph === "ovulation")) return [n, ph === "ovulation" ? "Today is likely your most fertile day. Sex today or in the 2 days before gives the best chance of pregnancy." : "These are your best days to try for a baby. Sex every 1–2 days in this window gives the best chance."];
  if (profile.goal === "avoid" && (ph === "fertile" || ph === "ovulation")) return [n, "Pregnancy is most likely now. Use condoms or another reliable method if you don't want to get pregnant."];
  return [n, d];
}

// The period date given during setup becomes real logged days, so it can be edited like any other
function materializeSetupPeriod() {
  const lp = profile.last_period_start;
  if (!lp) return;
  const len = Math.min(profile.period_len, diff(today, lp) + 1);
  const covered = Array.from({ length: Math.max(1, len) }, (_, i) => addDays(lp, i)).some(k => days[k] && days[k].flow);
  if (!covered) for (let i = 0; i < len; i++) { const k = addDays(lp, i); const e = entry(k); e.flow = i < 2 ? "medium" : "light"; days[k] = e; queueDay(k); }
  profile.last_period_start = null;
  Backend.saveProfile({ last_period_start: null, onboarded: true }).catch(() => {});
}
function openApp() {
  materializeSetupPeriod();
  show("app");
  $("hello").textContent = profile.name ? `Hi, ${profile.name}` : "Hi there";
  $("dateLine").textContent = fmt(today, { weekday: "long", day: "numeric", month: "long" });
  updateInstallUI(); renderPush();
  showTab("today");
  render();
}
function render() {
  const a = analyse();
  document.body.classList.toggle("no-fertile", !fertileShown());
  document.body.classList.toggle("has-fertile", fertileShown());
  $("bcHint").hidden = fertileShown();
  renderContext();
  renderLove(a); renderFertility(a); renderRing(a); renderHero(a); renderWeek(a); renderStats(a); renderCalendar(a); renderPanel(a); renderPhases(a); renderReminders(a);
}
const seenNotes = () => { try { return JSON.parse(localStorage.getItem("bloom-notes-seen")) || []; } catch { return []; } };
function renderContext() {
  const notes = [];
  if (HORMONAL.has(profile.birth_control)) notes.push(["bc", "var(--luteal-soft)", "var(--luteal)", "No fertile window shown", "Hormonal birth control usually stops ovulation, so Bloom doesn't predict fertile days for you. Any bleeding you log is still tracked."]);
  if (profile.goal === "avoid") notes.push(["avoid", "var(--period-soft)", "var(--period)", "Not a form of birth control", "Bloom's predictions are estimates. Use a reliable method, like condoms, if you don't want to get pregnant."]);
  if (profile.regularity === "irregular" || profile.conditions.some(c => ["pcos", "perimenopause", "breastfeeding"].includes(c))) notes.push(["irregular", "var(--follic-soft)", "var(--follic)", "Predictions are rough for now", "Your cycles may vary more than average. Bloom's dates get more accurate with every cycle you log."]);
  const seen = seenNotes(), box = $("contextNote");
  box.replaceChildren();
  for (const [key, bg, fg, title, text] of notes) {
    if (seen.includes(key)) continue;
    const ic = el("span", { class: "ic", text: "i" }); ic.style.background = bg; ic.style.color = fg;
    box.append(el("div", { class: "notice", role: "note" }, ic, el("div", null, el("h3", { text: title }), el("p", { text: text })),
      el("button", { type: "button", class: "btn", onclick: () => { try { localStorage.setItem("bloom-notes-seen", JSON.stringify(seenNotes().concat(key))); } catch {} renderContext(); } }, "Got it")));
  }
  box.hidden = !box.children.length;
}

// ---------- love notes: an affirmation and a self-care tip for today's phase ----------
const LOVE = {
  period: {
    notes: ["Rest is productive too. Your body is doing real work today.", "You don't have to do it all today. Gentle counts.", "Cramps don't make you weak. You're handling a lot, and you're handling it.", "Cancel plans if you need to. The people who love you will understand."],
    tips: ["Try a warm water bottle on your tummy or lower back for cramps.", "Iron-rich food like beans, spinach or red meat helps replace what you lose.", "Sip something warm. Ginger or peppermint tea can ease cramps and bloating.", "Light stretching or a slow walk can loosen up cramps more than lying still."],
  },
  follicular: {
    notes: ["New week energy. Say yes to the thing you've been putting off.", "You're glowing back up. Let yourself enjoy it.", "Your ideas are good. Write them down before they float away.", "This is a great time to try something new, just because you want to."],
    tips: ["Energy is rising, so it's a lovely time for a harder workout or dance class.", "Plan your big tasks this week while focus comes easily.", "Fresh fruit and veg help your body as estrogen rises.", "Book that catch-up with friends. You'll probably feel social."],
  },
  fertile: {
    notes: ["You walk in and the room notices. Own it.", "Your voice matters. Speak up in that meeting or group chat.", "Confidence looks good on you, and you've got plenty right now.", "You are magnetic, and you don't need anyone to confirm it."],
    tips: ["Clear, stretchy discharge is normal around now. It's a sign of ovulation.", "Drink plenty of water. You may feel warmer than usual.", "Some people feel a twinge on one side when they ovulate. That's normal.", "If you don't want to get pregnant, now's when protection matters most."],
  },
  luteal: {
    notes: ["Feeling extra? That's hormones, not a flaw. Be soft with yourself.", "You're allowed to say no and go home early.", "Craving chocolate is your body asking for magnesium. Permission granted.", "Your feelings are valid even when they're loud."],
    tips: ["Complex carbs and dark chocolate can steady moods and cravings.", "Cut back on salt and caffeine if you're bloated or tender.", "Wind down earlier. Sleep can feel lighter in this phase.", "Journal for five minutes. Naming a feeling makes it smaller."],
  },
  none: {
    notes: ["Welcome in. This is your space, at your pace.", "Getting to know your body is a gift to future you."],
    tips: ["Log your last period to get notes that match your phase.", "Even a quick daily mood check helps you spot patterns."],
  },
};
function renderLove(a) {
  const po = a.lastStart ? phaseOf(a, today) : null;
  let key = po ? po.phase : "none";
  if (key === "ovulation") key = "fertile";
  if (a.late > 0) key = "luteal";
  const set = LOVE[key];
  const seed = [...today].reduce((x, c) => x + c.charCodeAt(0), 0);
  $("loveText").textContent = set.notes[seed % set.notes.length];
  $("loveTip").textContent = set.tips[(seed + 1) % set.tips.length];
}

function svg(tag, attrs, text) { const e = document.createElementNS("http://www.w3.org/2000/svg", tag); for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v); if (text != null) e.textContent = text; return e; }
function arc(s, L, from, to, color) {
  if (to < from) return;
  const r = 96, C = 2 * Math.PI * r, seg = C / L, len = Math.max(0, (to - from + 1) * seg - 3);
  s.append(svg("circle", { cx: 120, cy: 120, r, fill: "none", stroke: color, "stroke-width": 18, "stroke-dasharray": `${len} ${C - len}`, "stroke-dashoffset": -((from - 1) * seg + 1.5), transform: "rotate(-90 120 120)" }));
}
function renderRing(a) {
  const s = $("ring"); s.replaceChildren();
  if (!a.lastStart) {
    arc(s, 1, 1, 1, "var(--line)");
    s.append(svg("text", { x: 120, y: 114, "text-anchor": "middle", "font-size": 20, "font-weight": 700 }, "No cycle yet"), svg("text", { x: 120, y: 140, "text-anchor": "middle", "font-size": 13, class: "ring-sub" }, "Log your last period"));
    $("phaseName").textContent = "Let's get started";
    $("phaseDesc").textContent = "Tap “Period started today”, or pick the day your last period started on the calendar and set its flow.";
    return;
  }
  const CL = a.curLen, day = diff(today, a.lastStart) + 1, L = Math.max(CL, day), P = a.periodLen, ov = diff(a.curOvDate, a.lastStart) + 1;
  arc(s, L, 1, P, "var(--period)");
  if (fertileShown()) {
    arc(s, L, P + 1, ov - 6, "var(--follic)"); arc(s, L, Math.max(P + 1, ov - 5), ov + 1, "var(--fertile)"); arc(s, L, ov + 2, CL, "var(--luteal)");
  } else { arc(s, L, P + 1, ov, "var(--follic)"); arc(s, L, ov + 1, CL, "var(--luteal)"); }
  if (L > CL) arc(s, L, CL + 1, L, "var(--warn)");
  const ang = ((day - 0.5) / L) * 2 * Math.PI - Math.PI / 2;
  s.append(svg("circle", { cx: 120 + 96 * Math.cos(ang), cy: 120 + 96 * Math.sin(ang), r: 13, fill: "var(--surface-solid)", stroke: "var(--ink)", "stroke-width": 3 }));
  s.append(svg("text", { x: 120, y: 92, "text-anchor": "middle", "font-size": 11, "font-weight": 600, class: "ring-sub" }, "CYCLE DAY"));
  s.append(svg("text", { x: 120, y: 140, "text-anchor": "middle", "font-size": 54, "font-weight": 700 }, String(day)));
  let sub;
  if (a.late > 0) sub = `${a.late} day${a.late > 1 ? "s" : ""} late`;
  else { const u = diff(a.nextStart, today); sub = u === 0 ? "Period expected today" : `Period in ${u} day${u > 1 ? "s" : ""}`; }
  s.append(svg("text", { x: 120, y: 166, "text-anchor": "middle", "font-size": 13, "font-weight": 500, class: "ring-sub" }, sub));
  const po = phaseOf(a, today);
  const ph = a.late > 0 ? "late" : (po ? po.phase : "luteal");
  const [n, d] = phaseText(ph);
  $("phaseName").textContent = n; $("phaseDesc").textContent = d;
}
function renderStats(a) {
  const num = (id, v, unit) => { $(id).replaceChildren(String(v), unit ? el("small", { text: unit }) : ""); };
  num("sCycle", a.cycleLen, a.hasOwnAvg ? "days" : "days (your estimate)");
  num("sPeriod", a.periodLen, "days");
  $("sNext").textContent = a.nextStart ? (a.late > 0 ? "Late" : short(a.nextStart)) : "–";
  $("sCount").textContent = a.cycles.length;
  const h = $("history"); h.replaceChildren();
  const recent = a.cycles.slice(-6).reverse();
  if (!recent.length) { h.append(el("p", { class: "fine", text: "Your past cycles will appear here once you've logged two periods." })); return; }
  h.append(el("div", { class: "label", text: "Recent cycles" }));
  const max = Math.max(40, ...recent.map(c => c.len));
  for (const c of recent) {
    const bar = el("div", { class: "hbar" }); bar.style.width = (c.len / max * 100) + "%";
    const b = el("b"); b.style.width = (c.plen / c.len * 100) + "%"; bar.append(b);
    h.append(el("div", { class: "hrow" }, el("span", { text: short(c.start) }), el("div", null, bar), el("span", { class: "n", text: c.len + "d" })));
  }
}
function renderCalendar(a) {
  const [y, m] = viewMonth.split("-").map(Number);
  const first = toKey(new Date(Date.UTC(y, m - 1, 1)));
  $("monthTitle").textContent = fmt(first, { month: "long", year: "numeric" });
  const gridStart = addDays(first, -fromKey(first).getUTCDay());
  const box = $("days"); box.replaceChildren();
  const fert = fertileShown();
  for (let i = 0; i < 42; i++) {
    const k = addDays(gridStart, i);
    if (i >= 35 && k.slice(0, 7) !== viewMonth) break;
    const d = days[k] || {};
    const b = el("button", { type: "button", class: "day", text: String(+k.slice(8)) });
    if (k.slice(0, 7) !== viewMonth) b.classList.add("out");
    const isFlow = ["light", "medium", "heavy"].includes(d.flow);
    const setupDay = !isFlow && a.runs.some(r => r.fromSetup && k >= r.start && k <= r.end);
    if (isFlow || setupDay) b.classList.add("flow");
    else if (d.flow === "spotting") b.classList.add("spot");
    else if (a.pred.has(k) && k > today) b.classList.add("pred");
    else if (fert && k >= (a.lastStart || "") && a.fertile.has(k)) { b.classList.add("fertile"); if (a.ovu.has(k)) b.classList.add("ovu"); }
    if (k === today) b.classList.add("today");
    if (k === selected) b.classList.add("sel");
    const po = phaseOf(a, k);
    if (po && (po.phase === "follicular" || po.phase === "luteal") && !b.classList.contains("flow") && !b.classList.contains("pred") && !b.classList.contains("fertile")) b.classList.add("ph-" + po.phase);
    if ((d.symptoms && d.symptoms.length) || d.mood || d.note || d.bbt != null || d.mucus || d.sex || d.preg_test) b.append(el("span", { class: "dot" }));
    if (d.lh === "positive" && fertileShown()) b.append(el("span", { class: "lh-badge", title: "Positive ovulation test", text: "+" }));
    let lbl = fmt(k, { weekday: "long", month: "long", day: "numeric" });
    if (isFlow) lbl += `, period, ${d.flow} flow`; else if (setupDay) lbl += ", period (from setup)"; else if (b.classList.contains("pred")) lbl += ", predicted period"; else if (b.classList.contains("ovu")) lbl += ", estimated ovulation"; else if (b.classList.contains("fertile")) lbl += ", fertile window"; else if (po && po.phase !== "period") lbl += `, ${po.phase} phase`;
    b.setAttribute("aria-label", lbl);
    b.addEventListener("click", () => { selected = k; if (k.slice(0, 7) !== viewMonth) viewMonth = k.slice(0, 7); render(); if (moveFrom) setTimeout(() => $("periodActions").scrollIntoView({ block: "center", behavior: "smooth" }), 60); });
    box.append(b);
  }
}

// saving day logs: one write in flight per day, coalesced
const dayTimers = {}, dayBusy = {}, dayAgain = {};
function setSave(text) { $("saveState").textContent = text; }
function queueDay(k) { clearTimeout(dayTimers[k]); setSave("Saving…"); dayTimers[k] = setTimeout(() => flushDay(k), 500); }
async function flushDay(k) {
  if (dayBusy[k]) { dayAgain[k] = true; return; }
  dayBusy[k] = true;
  try { await Backend.saveDay(k, days[k] || null); clearPending(k); setSave("Saved"); }
  catch (e) { markPending(k); setSave("Saved on this phone. It will sync when you're back online."); }
  dayBusy[k] = false;
  if (dayAgain[k]) { dayAgain[k] = false; flushDay(k); }
}
function entry(k) { return days[k] ? Object.assign({}, days[k]) : {}; }
function put(k, e) {
  const empty = !e.flow && !(e.symptoms && e.symptoms.length) && !e.mood && !e.note && e.bbt == null && !e.mucus && !e.lh && !e.sex && !e.preg_test;
  if (empty) delete days[k]; else days[k] = e;
  cacheSave();
  queueDay(k);
}
function chip(label, pressed, onClick, cls, disabled) {
  return el("button", { type: "button", class: "chip" + (cls ? " " + cls : ""), "aria-pressed": pressed ? "true" : "false", disabled: !!disabled, onclick: onClick }, label);
}
function renderPanel(a) {
  const k = selected, d = days[k] || {}, future = k > today;
  $("panelTitle").textContent = k === today ? "Today, " + fmt(k, { month: "long", day: "numeric" }) : fmt(k, { weekday: "long", month: "long", day: "numeric" });
  const po = phaseOf(a, k);
  const L = { period: "Menstrual", follicular: "Follicular", fertile: "Fertile window", ovulation: "Est. ovulation", luteal: "Luteal" };
  $("panelCycleDay").textContent = po ? `Cycle day ${po.day} · ${L[po.phase]}` : "";
  const note = $("predNote");
  if (future) { note.hidden = false; note.textContent = a.pred.has(k) ? "Predicted period day. You can log flow once the day arrives." : fertileShown() && a.ovu.has(k) ? "Estimated ovulation day." : fertileShown() && a.fertile.has(k) ? "Predicted fertile window." : "Future day. You can log it once it arrives."; }
  else note.hidden = true;
  const fs = $("flowSeg"); fs.replaceChildren();
  for (const [v, l] of FLOWS) fs.append(chip(l, (d.flow || "none") === v, () => { const e = entry(k); if (v === "none") delete e.flow; else e.flow = v; put(k, e); render(); }, "", future));
  const ss = $("symSeg"); ss.replaceChildren();
  for (const s of SYMPTOMS) ss.append(chip(s, (d.symptoms || []).includes(s), () => { const e = entry(k); const set = new Set(e.symptoms || []); set.has(s) ? set.delete(s) : set.add(s); e.symptoms = SYMPTOMS.filter(x => set.has(x)); if (!e.symptoms.length) delete e.symptoms; put(k, e); render(); }, "sym", future));
  const ms = $("moodSeg"); ms.replaceChildren();
  for (const mo of MOODS) ms.append(chip(mo, d.mood === mo, () => { const e = entry(k); if (e.mood === mo) delete e.mood; else e.mood = mo; put(k, e); render(); }, "sym", future));
  renderPeriodActions(a, k, future);
  renderSigns(k, d, future);
  const ta = $("note"); if (document.activeElement !== ta) ta.value = d.note || ""; ta.disabled = future;

}
// ---------- tabs ----------
function showTab(name) {
  document.querySelectorAll(".pane").forEach(p => { p.hidden = p.dataset.pane !== name; });
  document.querySelectorAll(".tabbar [data-tab]").forEach(b => { if (b.dataset.tab === name) b.setAttribute("aria-current", "page"); else b.removeAttribute("aria-current"); });
  window.scrollTo(0, 0);
}
document.querySelectorAll(".tabbar [data-tab]").forEach(b => b.addEventListener("click", () => showTab(b.dataset.tab)));
$("tabSettings").addEventListener("click", () => openSettings());
// jump to today's log in the Calendar tab, at the right section
function goLog(targetId, day) {
  selected = day || today; viewMonth = selected.slice(0, 7); showTab("calendar"); render();
  const t = $(targetId); if (!t) return;
  t.scrollIntoView({ behavior: "auto", block: "center" });
  const f = t.tagName === "INPUT" || t.tagName === "TEXTAREA" ? t : t.querySelector("button");
  if (f) f.focus({ preventScroll: true });
}
document.querySelectorAll(".quick [data-go]").forEach(b => b.addEventListener("click", () => goLog(b.dataset.go)));

// ---------- week strip and prediction card ----------
function renderWeek(a) {
  const box = $("week"); box.replaceChildren();
  const start = addDays(today, -fromKey(today).getUTCDay()), fert = fertileShown();
  for (let i = 0; i < 7; i++) {
    const k = addDays(start, i), d = days[k] || {};
    const b = el("button", { type: "button", class: "wk" }, el("span", { class: "wk-d", text: fmt(k, { weekday: "narrow" }) }), el("span", { class: "wk-n", text: String(+k.slice(8)) }));
    if (["light", "medium", "heavy"].includes(d.flow)) b.classList.add("flow");
    else if (a.pred.has(k) && k > today) b.classList.add("pred");
    else if (fert && a.fertile.has(k) && k >= (a.lastStart || "")) b.classList.add(a.ovu.has(k) ? "ovu" : "fertile");
    if (k === today) b.classList.add("today");
    b.setAttribute("aria-label", fmt(k, { weekday: "long", month: "long", day: "numeric" }));
    b.addEventListener("click", () => goLog("panelTitle", k));
    box.append(b);
  }
}
function renderHero(a) {
  const d = days[today] || {}, onPeriod = ["light", "medium", "heavy"].includes(d.flow);
  $("startTodayLabel").textContent = onPeriod ? "Period logged" : "Log period";
  let label = "Prediction", title, sub = "";
  if (!a.lastStart) { title = "Let's start"; sub = "Log your period to see your predictions."; }
  else {
    const po = phaseOf(a, today), f = fertilityOf(a, today), cd = diff(today, a.lastStart) + 1;
    if (a.late > 0) title = `Period ${a.late} day${a.late > 1 ? "s" : ""} late`;
    else if (onPeriod || (po && po.phase === "period")) { label = "Today"; title = `Period day ${cd}`; }
    else if (po && po.phase === "ovulation") title = "Ovulation day";
    else if (po && po.phase === "fertile") title = "Fertile window";
    else { const u = diff(a.nextStart, today); title = u === 0 ? "Period due today" : `Period in ${u} day${u > 1 ? "s" : ""}`; }
    sub = `Cycle day ${cd}` + (f ? ` · ${LEVELS[f.level]} chance of pregnancy` : "");
  }
  $("heroLabel").textContent = label; $("heroTitle").textContent = title; $("heroSub").textContent = sub;
}

// ---------- fertility signs on the day panel ----------
const toUnit = c => profile.temp_unit === "F" ? Math.round((c * 9 / 5 + 32) * 100) / 100 : c;
const fromUnit = v => profile.temp_unit === "F" ? Math.round(((v - 32) * 5 / 9) * 100) / 100 : v;
const unitLabel = () => profile.temp_unit === "F" ? "°F" : "°C";
function runContaining(a, k) { return a.runs.find(r => !r.fromSetup && k >= r.start && k <= r.end) || null; }
let removeArmed = "";
// Move a logged period so it starts on a new day, keeping each day's flow in order
function movePeriod(run, newStart) {
  const flows = [];
  for (let d = run.start; d <= run.end; d = addDays(d, 1)) flows.push(days[d] && days[d].flow ? days[d].flow : null);
  for (let d = run.start; d <= run.end; d = addDays(d, 1)) if (days[d] && days[d].flow) { const e = entry(d); delete e.flow; put(d, e); }
  flows.forEach((f, i) => { const d = addDays(newStart, i); if (!f || d > today) return; const e = entry(d); e.flow = f; put(d, e); });
}
function afterPeriodChange(msg) {
  render();
  const a2 = analyse();
  const next = a2.nextStart ? (a2.late > 0 ? "Your period is marked late." : `Next period now expected ${fmt(a2.nextStart, { weekday: "short", month: "short", day: "numeric" })}.`) : "";
  toast(`${msg} ${next}`.trim());
}
let moveFrom = null; // a period waiting for its new start day
function renderPeriodActions(a, k, future) {
  const box = $("periodActions"); box.replaceChildren();
  if (future) return;
  const run = runContaining(a, k);
  // finishing a "change start date"
  if (moveFrom && (!run || run.start === moveFrom.start) && k !== moveFrom.start) {
    box.append(el("button", { type: "button", class: "btn small primary", onclick: () => {
      const from = moveFrom; moveFrom = null; movePeriod(from, k); selected = k; afterPeriodChange(`Period moved to start ${short(k)}.`);
    } }, `Make ${short(k)} the first day`));
    box.append(el("button", { type: "button", class: "btn small", onclick: () => { moveFrom = null; render(); } }, "Cancel"));
    box.append(el("span", { class: "fine", text: "Or tap a different day on the calendar." }));
    return;
  }
  if (run) {
    const label = run.start === run.end ? short(run.start) : `${short(run.start)} – ${short(run.end)}`;
    const armed = removeArmed === run.start;
    box.append(el("button", { type: "button", class: "btn small", onclick: () => {
      moveFrom = run; toast("Now tap the day your period actually started");
      showTab("calendar"); $("monthTitle").scrollIntoView({ block: "start" });
    } }, "Change start date"));
    box.append(el("button", { type: "button", class: "btn small danger", onclick: () => {
      if (!armed) { removeArmed = run.start; renderPeriodActions(a, k, future); return; }
      removeArmed = ""; moveFrom = null;
      for (let d = run.start; d <= run.end; d = addDays(d, 1)) { if (days[d] && days[d].flow) { const e = entry(d); delete e.flow; put(d, e); } }
      afterPeriodChange(`Removed the period from ${label}.`);
    } }, armed ? "Tap again to remove it" : "Remove this period"));
    box.append(el("span", { class: "fine", text: `This period: ${label}. Change its start date, or set the flow on single days.` }));
    return;
  }
  // a logged period close by: offer to move it here instead of adding a second one
  const near = a.runs.filter(r => !r.fromSetup && Math.abs(diff(k, r.start)) <= 10).sort((x, y) => Math.abs(diff(k, x.start)) - Math.abs(diff(k, y.start)))[0];
  if (near) {
    box.append(el("button", { type: "button", class: "btn small primary", onclick: () => { movePeriod(near, k); afterPeriodChange(`Period moved to start ${short(k)}.`); } },
      `Move my period to start ${short(k)}`));
    box.append(el("button", { type: "button", class: "btn small", onclick: () => { markPeriodFrom(a, k); } }, "This is a new period"));
    box.append(el("span", { class: "fine", text: `You have a period logged from ${short(near.start)}. Move it here if that date was wrong.` }));
    return;
  }
  box.append(el("button", { type: "button", class: "btn small", onclick: () => markPeriodFrom(a, k) }, "My period started this day"));
}
function markPeriodFrom(a, k) {
  const len = a.periodLen;
  for (let i = 0; i < len; i++) { const d = addDays(k, i); if (d > today) break; if (days[d] && days[d].flow) continue; const e = entry(d); e.flow = i < 2 ? "medium" : "light"; put(d, e); }
  afterPeriodChange(`Marked a ${len}-day period from ${short(k)}.`);
}
function renderSigns(k, d, future) {
  const fert = fertileShown();
  $("fertSigns").hidden = !fert;
  $("bbtUnit").textContent = unitLabel();
  const inp = $("bbtInput");
  if (document.activeElement !== inp) inp.value = d.bbt != null ? toUnit(d.bbt).toFixed(2) : "";
  inp.disabled = future;
  inp.placeholder = profile.temp_unit === "F" ? "e.g. 97.70" : "e.g. 36.50";
  const pick = (id, opts, field) => {
    const box = $(id); box.replaceChildren();
    for (const [v, l] of opts) box.append(chip(l, d[field] === v, () => { const e = entry(k); if (e[field] === v) delete e[field]; else e[field] = v; put(k, e); render(); }, "sym", future));
  };
  pick("mucusSeg", MUCUS, "mucus");
  pick("lhSeg", [["negative", "Negative"], ["positive", "Positive"]], "lh");
  pick("sexSeg", [["protected", "Protected"], ["unprotected", "Unprotected"]], "sex");
  pick("pregSeg", [["negative", "Negative"], ["positive", "Positive"]], "preg_test");
  $("pregNote").hidden = d.preg_test !== "positive";
}
let bbtTimer;
$("bbtInput").addEventListener("input", e => {
  clearTimeout(bbtTimer); const k = selected, raw = e.target.value.trim().replace(",", ".");
  bbtTimer = setTimeout(() => {
    const en = entry(k);
    if (!raw) { delete en.bbt; put(k, en); showError("bbtError", ""); render(); return; }
    const c = fromUnit(parseFloat(raw));
    if (!(c >= 34 && c <= 40)) { showError("bbtError", profile.temp_unit === "F" ? "Enter a temperature between 93.2 and 104 °F." : "Enter a temperature between 34 and 40 °C."); return; }
    showError("bbtError", ""); en.bbt = Math.round(c * 100) / 100; put(k, en); render();
  }, 700);
});

// ---------- fertility today + ovulation status ----------
function renderFertility(a) {
  const card = $("fertCard");
  card.hidden = !fertileShown();
  if (card.hidden) return;
  const f = fertilityOf(a, today);
  const meter = $("fertMeter"); meter.replaceChildren();
  LEVELS.forEach((l, i) => { const seg = el("span", { class: "seg-" + i + (f && i <= f.level ? " on" : "") }); meter.append(seg); });
  $("fertLevel").textContent = f ? LEVELS[f.level] : "Log a period first";
  $("fertLevel").dataset.level = f ? f.level : "";
  $("fertWhy").textContent = f ? f.why : "Bloom needs your last period date to estimate your fertile days.";
  let advice = "";
  if (f && profile.goal === "conceive") advice = ["Not your most fertile day. Keep logging so Bloom can pinpoint ovulation.", "Fertility is rising. Sex every 1–2 days from now improves your chances.", "Great time to try. Sex today or tomorrow gives a good chance.", "Best time to try. Today and tomorrow are your most fertile days."][f.level];
  if (f && profile.goal === "avoid") advice = ["Lower chance today, but no day is completely safe without protection.", "Pregnancy is possible. Use protection.", "High chance of pregnancy. Use protection or avoid sex.", "Highest chance of pregnancy. Use protection or avoid sex."][f.level];
  if (f && f.past && profile.goal === "conceive") advice = "Ovulation has passed for this cycle. Fingers crossed! If your period is late, take a pregnancy test.";
  if (f && f.past && profile.goal === "avoid") advice = "Ovulation has passed, so pregnancy is unlikely until your next cycle. Keep using protection if you're unsure.";
  $("fertAdvice").textContent = advice; $("fertAdvice").hidden = !advice;
  // ovulation line
  let ovText;
  if (!a.lastStart) ovText = "";
  else if (a.curOv && a.curOv.confirmed) ovText = `Ovulation confirmed on ${short(a.curOv.ov)} by your temperature rise.`;
  else if (a.curOv && a.curOv.method === "lh") ovText = `Ovulation likely on ${short(a.curOv.ov)}, the day after your positive ovulation test.`;
  else if (a.curOv) ovText = `Ovulation likely around ${short(a.curOv.ov)}, your last egg-white or watery mucus day.`;
  else ovText = diff(a.curOvDate, today) >= 0 ? `Ovulation expected around ${short(a.curOvDate)}.` : `Ovulation was expected around ${short(a.curOvDate)}. Log your temperature or ovulation tests to confirm it next cycle.`;
  if (a.ownLuteal) ovText += ` Your luteal phase is about ${a.luteal} days, so Bloom uses that for your period dates.`;
  $("ovStatus").textContent = ovText;
  renderBBT(a);
}
document.querySelectorAll("[data-log]").forEach(b => b.addEventListener("click", () => goLog({ temp: "bbtInput", lh: "lhSeg", mucus: "mucusSeg" }[b.dataset.log])));

// ---------- temperature chart for this cycle ----------
function renderBBT(a) {
  const box = $("bbtChart"), tip = $("bbtTip"); box.replaceChildren(); tip.hidden = true;
  const empty = $("bbtEmpty");
  if (!a.lastStart) { empty.hidden = false; return; }
  const L = Math.max(a.curLen, diff(today, a.lastStart) + 1);
  const pts = [];
  for (let i = 0; i < L; i++) { const k = addDays(a.lastStart, i); if (days[k] && typeof days[k].bbt === "number") pts.push({ day: i + 1, k, t: toUnit(days[k].bbt) }); }
  empty.hidden = pts.length > 0;
  $("bbtTable").replaceChildren(...pts.map(p => el("tr", null, el("td", { text: short(p.k) }), el("td", { text: `Day ${p.day}` }), el("td", { text: p.t.toFixed(2) + unitLabel() }))));
  if (!pts.length) return;
  const W = Math.max(280, Math.round(box.clientWidth || 300)), H = 190, m = { l: 40, r: 10, t: 12, b: 24 };
  const ts = pts.map(p => p.t);
  const cover = a.curOv && a.curOv.confirmed ? toUnit(a.curOv.cover) : null;
  const step = profile.temp_unit === "F" ? 0.5 : 0.2;
  let lo = Math.floor((Math.min(...ts, cover ?? Infinity) - step / 2) / step) * step, hi = Math.ceil((Math.max(...ts, cover ?? -Infinity) + step / 2) / step) * step;
  if (hi - lo < step * 3) hi = lo + step * 3;
  const x = d => m.l + (d - 1) / Math.max(1, L - 1) * (W - m.l - m.r);
  const y = t => m.t + (hi - t) / (hi - lo) * (H - m.t - m.b);
  const s = svg("svg", { viewBox: `0 0 ${W} ${H}`, class: "bbt-svg", role: "img", "aria-label": `Temperature chart for this cycle: ${pts.length} readings` });
  for (let t = lo; t <= hi + 1e-9; t += step) {
    s.append(svg("line", { x1: m.l, x2: W - m.r, y1: y(t), y2: y(t), class: "grid" }));
    s.append(svg("text", { x: m.l - 6, y: y(t) + 4, "text-anchor": "end", class: "tick" }, t.toFixed(profile.temp_unit === "F" ? 1 : 1)));
  }
  const tickEvery = W < 400 ? (L > 30 ? 10 : 7) : (L > 30 ? 7 : 5);
  for (let d = 1; d <= L; d += tickEvery) s.append(svg("text", { x: x(d), y: H - 8, "text-anchor": "middle", class: "tick" }, String(d)));
  // fertile window band and ovulation line
  const ovDay = diff(a.curOvDate, a.lastStart) + 1;
  s.append(svg("rect", { x: x(Math.max(1, ovDay - 5)), y: m.t, width: Math.max(0, x(Math.min(L, ovDay + 1)) - x(Math.max(1, ovDay - 5))), height: H - m.t - m.b, class: "fert-band" }));
  s.append(svg("line", { x1: x(ovDay), x2: x(ovDay), y1: m.t, y2: H - m.b, class: a.curOv ? "ov-line" : "ov-line est" }));
  if (cover != null) {
    s.append(svg("line", { x1: m.l, x2: W - m.r, y1: y(cover), y2: y(cover), class: "cover" }));
    s.append(svg("text", { x: W - m.r - 4, y: y(cover) - 6, "text-anchor": "end", class: "tick" }, "coverline"));
  }
  if (pts.length > 1) s.append(svg("path", { d: pts.map((p, i) => (i ? "L" : "M") + x(p.day).toFixed(1) + " " + y(p.t).toFixed(1)).join(" "), class: "bbt-line" }));
  for (const p of pts) {
    const hit = svg("circle", { cx: x(p.day), cy: y(p.t), r: 12, class: "hit", tabindex: "0", "aria-label": `${short(p.k)}, cycle day ${p.day}: ${p.t.toFixed(2)}${unitLabel()}` });
    const dot = svg("circle", { cx: x(p.day), cy: y(p.t), r: 4.5, class: "bbt-dot" });
    const showTip = () => { tip.textContent = `${short(p.k)} · day ${p.day} · ${p.t.toFixed(2)}${unitLabel()}`; tip.hidden = false;
      const bx = box.getBoundingClientRect(), px = x(p.day) / W * bx.width, py = y(p.t) / H * bx.height;
      tip.style.left = Math.min(Math.max(px, 70), bx.width - 70) + "px"; tip.style.top = py + "px"; };
    hit.addEventListener("mouseenter", showTip); hit.addEventListener("focus", showTip);
    hit.addEventListener("mouseleave", () => { tip.hidden = true; }); hit.addEventListener("blur", () => { tip.hidden = true; });
    s.append(dot, hit);
  }
  box.append(s);
}

let noteTimer;
$("note").addEventListener("input", e => {
  clearTimeout(noteTimer); const k = selected, v = e.target.value;
  noteTimer = setTimeout(() => { const en = entry(k); if (v.trim()) en.note = v.slice(0, 2000); else delete en.note; put(k, en); renderCalendar(analyse()); }, 500);
});

function phaseRanges(a) {
  if (!a.lastStart) return null;
  const run = a.runs[a.runs.length - 1], st = a.lastStart, L = a.curLen;
  const P = Math.min(Math.max(diff(run.end, run.start) + 1, run.end >= addDays(today, -1) ? a.periodLen : 1), L);
  const ov = diff(a.curOvDate, st) + 1, d = n => addDays(st, n - 1);
  if (!fertileShown()) return [
    { key: "period", name: "Bleed", color: "period", from: d(1), to: d(P) },
    { key: "follicular", name: "Follicular", color: "follic", from: d(P + 1), to: d(ov) },
    { key: "luteal", name: "Luteal", color: "luteal", from: d(ov + 1), to: d(L) },
  ].filter(r => r.from <= r.to);
  const fs = Math.max(P + 1, ov - 5);
  return [
    { key: "period", name: "Menstrual", color: "period", from: d(1), to: d(P) },
    { key: "follicular", name: "Follicular", color: "follic", from: d(P + 1), to: d(fs - 1) },
    { key: "fertile", name: profile.goal === "conceive" ? "Fertile window (best days to try)" : "Fertile window", color: "fertile", from: d(fs), to: d(ov + 1) },
    { key: "ovulation", name: a.curOv && a.curOv.confirmed ? "Ovulation (confirmed)" : a.curOv ? "Ovulation (from your signs)" : "Ovulation (est.)", color: "fertile", from: d(ov), to: d(ov) },
    { key: "luteal", name: "Luteal", color: "luteal", from: d(ov + 2), to: d(L) },
  ].filter(r => r.from <= r.to);
}
function renderPhases(a) {
  const box = $("phases"), bar = $("pbar"); box.replaceChildren(); bar.replaceChildren();
  const ranges = phaseRanges(a);
  if (!ranges) { box.append(el("p", { class: "fine", text: "Log a period to see when each phase of your cycle falls." })); return; }
  const nowPh = phaseOf(a, today);
  for (const r of ranges) if (r.key !== "ovulation") { const s = el("span"); s.style.background = `var(--${r.color})`; s.style.flex = String(diff(r.to, r.from) + 1); bar.append(s); }
  for (const r of ranges) {
    const isNow = a.late === 0 && today >= r.from && today <= r.to && (r.key !== "fertile" || !nowPh || nowPh.phase !== "ovulation");
    const sw = el("span", { class: "sw" }); sw.style.background = `var(--${r.color})`;
    if (r.key === "ovulation") { sw.style.background = "transparent"; sw.style.boxShadow = "inset 0 0 0 2px var(--fertile)"; sw.style.borderRadius = "50%"; }
    box.append(el("div", { class: "prow" + (isNow ? " now" : "") }, sw, el("span", { class: "nm" }, r.name, isNow ? el("span", { class: "pill", text: "Now" }) : null),
      el("span", { class: "dt", text: r.from === r.to ? short(r.from) : `${short(r.from)} – ${short(r.to)}` })));
  }
  const sw = el("span", { class: "sw" }); sw.style.boxShadow = "inset 0 0 0 2px var(--period)"; sw.style.borderRadius = "50%";
  box.append(el("div", { class: "prow" + (a.late > 0 ? " now" : "") }, sw, el("span", { class: "nm", text: a.late > 0 ? `Next period (${a.late}d late)` : "Next period" }), el("span", { class: "dt", text: short(a.late > 0 ? addDays(today, 1) : a.nextStart) })));
}

// ---------- reminders ----------
function reminderList(a, cycles) {
  const r = profile.reminders, out = [], fert = fertileShown();
  if (!a.lastStart) return out;
  [a.lastStart].concat(a.predStarts.slice(0, cycles)).forEach((cs, i) => {
    const ov = i === 0 ? a.curOvDate : addDays(cs, a.cycleLen - LUTEAL);
    if (fert && r.lhTest && !(i === 0 && a.curOv)) out.push({ type: "lh", date: addDays(ov, -4), title: "Start ovulation tests today", detail: "Test once a day, in the afternoon, until you get a positive. Log each result in Bloom." });
    if (fert && r.fertile) out.push({ type: "fertile", date: addDays(ov, -5), title: profile.goal === "conceive" ? "Your fertile window starts today" : "Fertile window starts today", detail: `Most fertile days run until ${short(addDays(ov, 1))}.` });
    if (fert && r.ovulation) out.push({ type: "ovulation", date: ov, title: "Estimated ovulation today", detail: "This is the peak of your fertile window." });
    if (i > 0) {
      if (r.period) out.push({ type: "period", date: addDays(cs, -r.periodDays), title: `Period expected in ${r.periodDays} day${r.periodDays > 1 ? "s" : ""}`, detail: `Predicted to start ${fmt(cs, { weekday: "long", month: "short", day: "numeric" })}.` });
      if (r.check) out.push({ type: "check", date: cs, title: "Period due today", detail: "Log it in Bloom when it starts so predictions stay accurate." });
    }
  });
  return out.filter(x => x.date >= today).sort((x, y) => x.date < y.date ? -1 : x.date > y.date ? 1 : 0);
}
function renderReminders(a) {
  const list = $("remList"); list.replaceChildren();
  const up = reminderList(a, 3);
  if (!up.length) list.append(el("li", { class: "fine", style: "display:block", text: a.lastStart ? "No reminders turned on. Choose some in Settings." : "Reminders appear once you've logged a period." }));
  for (const x of up.slice(0, 4)) list.append(el("li", null, el("span", { class: "when", text: x.date === today ? "Today" : fmt(x.date, { weekday: "short", month: "short", day: "numeric" }) }), el("span", { text: x.title })));
  const due = up.find(x => x.date === today), key = due ? due.type + due.date : "";
  $("alertBanner").hidden = !due || dismissedAlert === key;
  if (due) $("alertText").textContent = `${due.title}. ${due.detail}`;
  $("icsBtn").disabled = !up.length;
}
$("alertDismiss").addEventListener("click", () => { const due = reminderList(analyse(), 3).find(x => x.date === today); dismissedAlert = due ? due.type + due.date : ""; $("alertBanner").hidden = true; });

function reminderToggles(r, onChange, compact) {
  const wrap = el("div", { class: "toggles" });
  const cb = (key, label) => el("label", { class: "toggle cb" }, el("input", { type: "checkbox", checked: r[key], onchange: e => { r[key] = e.target.checked; onChange(); } }), label);
  const daysBefore = el("input", { type: "number", min: "1", max: "7", value: r.periodDays, "aria-label": "Days before", onchange: e => { const v = Math.round(+e.target.value); if (v >= 1 && v <= 7) { r.periodDays = v; onChange(); } else { e.target.value = r.periodDays; toast("Enter 1 to 7 days"); } } });
  wrap.append(el("label", { class: "toggle" }, el("input", { type: "checkbox", checked: r.period, onchange: e => { r.period = e.target.checked; onChange(); } }), "Period is coming up,", daysBefore, "days before"));
  wrap.append(cb("loveNote", "A love note and self-care tip every morning"));
  wrap.append(cb("check", "Check-in on the day my period is due"));
  if (!profile || fertileShown() || compact) wrap.append(cb("lhTest", "When to start ovulation tests"));
  if (!profile || fertileShown() || compact) { wrap.append(cb("fertile", "Fertile window starts")); wrap.append(cb("ovulation", "Estimated ovulation day")); }
  wrap.append(el("label", { class: "toggle" }, "Remind me at", el("input", { type: "time", value: r.time, onchange: e => { if (/^\d{2}:\d{2}$/.test(e.target.value)) { r.time = e.target.value; onChange(); } } })));
  wrap.append(cb("discreet", "Keep reminders discreet (notifications and calendar just say “Bloom”)"));
  return wrap;
}

// .ics export: works with Google Calendar, Apple Calendar and Outlook
function icsText(list) {
  const tz = (() => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone; } catch { return ""; } })();
  const r = profile.reminders, [hh, mm] = r.time.split(":").map(Number);
  const stamp = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d+/, "");
  const esc = s => s.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\n/g, "\\n");
  const dt = (date, plus) => { const d = new Date(fromKey(date).getTime() + (hh * 60 + mm + plus) * 60000); return toKey(d).replace(/-/g, "") + "T" + String(d.getUTCHours()).padStart(2, "0") + String(d.getUTCMinutes()).padStart(2, "0") + "00"; };
  const tzp = tz ? `;TZID=${tz}` : "";
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Bloom//Cycle reminders//EN", "CALSCALE:GREGORIAN", "METHOD:PUBLISH", "X-WR-CALNAME:Bloom reminders"];
  for (const x of list) {
    const title = r.discreet ? "Bloom reminder" : x.title;
    const desc = r.discreet ? "Open Bloom to see this reminder." : x.detail;
    lines.push("BEGIN:VEVENT", `UID:bloom-${x.type}-${x.date}@bloom`, `DTSTAMP:${stamp}`, `DTSTART${tzp}:${dt(x.date, 0)}`, `DTEND${tzp}:${dt(x.date, 15)}`,
      `SUMMARY:${esc(title)}`, `DESCRIPTION:${esc(desc)}`, "CLASS:PRIVATE", "TRANSP:TRANSPARENT",
      "BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${esc(title)}`, "TRIGGER:PT0M", "END:VALARM", "END:VEVENT");
  }
  lines.push("END:VCALENDAR");
  return lines.join("\r\n");
}
function download(name, text, type) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = el("a", { href: url, download: name }); document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
$("icsBtn").addEventListener("click", () => {
  const list = reminderList(analyse(), 3);
  if (!list.length) return;
  download("bloom-reminders.ics", icsText(list), "text/calendar");
  toast(`Downloaded ${list.length} reminders. Open the file to add them to your calendar.`);
});

// ---------- tracker controls ----------
$("startToday").addEventListener("click", () => { if (days[today] && ["light", "medium", "heavy"].includes(days[today].flow)) { goLog("flowSeg"); return; } const e = entry(today); e.flow = "medium"; put(today, e); selected = today; viewMonth = today.slice(0, 7); render(); toast("Period logged for today. Tap again to change the flow."); });
$("logToday").addEventListener("click", () => goLog("panelTitle"));
const shiftMonth = n => { const [y, m] = viewMonth.split("-").map(Number); viewMonth = toKey(new Date(Date.UTC(y, m - 1 + n, 1))).slice(0, 7); render(); };
$("prevM").addEventListener("click", () => shiftMonth(-1));
$("nextM").addEventListener("click", () => shiftMonth(1));
$("thisM").addEventListener("click", () => { viewMonth = today.slice(0, 7); selected = today; render(); });

// ---------- settings drawer ----------
let profTimer;
function saveProfileSoon() {
  clearTimeout(profTimer);
  profTimer = setTimeout(async () => {
    cacheSave();
    try { await Backend.saveProfile(profilePayload()); clearPending("profile"); }
    catch (e) { markPending("profile"); toast("Saved on this phone. It will sync when you're back online."); }
  }, 500);
}
function openSettings() {
  $("drawer").hidden = false; $("scrim").hidden = false;
  bgPicker($("bgGridSettings"), profile.theme, k => { profile.theme = k; applyTheme(k); saveProfileSoon(); });
  const gs = $("goalSeg"); gs.replaceChildren();
  for (const [k, l] of GOALS) gs.append(chip(l, profile.goal === k, () => { profile.goal = k; saveProfileSoon(); openSettings(); render(); }));
  $("setCycle").value = profile.cycle_len; $("setPeriod").value = profile.period_len;
  const bc = $("setBC"); bc.replaceChildren();
  for (const [k, l] of BIRTH_CONTROL) bc.append(el("option", { value: k, text: l, selected: profile.birth_control === k }));
  const rg = $("setReg"); rg.replaceChildren();
  for (const [k, l] of [["regular", "Yes, mostly"], ["irregular", "No, they vary a lot"], ["unsure", "I'm not sure"]]) rg.append(chip(l, profile.regularity === k, () => { profile.regularity = k; saveProfileSoon(); openSettings(); render(); }));
  const cd = $("setCond"); cd.replaceChildren();
  for (const [k, l] of CONDITIONS) cd.append(chip(l, profile.conditions.includes(k), () => { const s = new Set(profile.conditions); s.has(k) ? s.delete(k) : s.add(k); profile.conditions = CONDITIONS.map(c => c[0]).filter(c => s.has(c)); saveProfileSoon(); openSettings(); render(); }, "sym"));
  const us = $("unitSeg"); us.replaceChildren();
  for (const [u, l] of [["C", "Celsius (°C)"], ["F", "Fahrenheit (°F)"]]) us.append(chip(l, profile.temp_unit === u, () => { profile.temp_unit = u; saveProfileSoon(); openSettings(); render(); }));
  $("remToggles").replaceChildren(reminderToggles(profile.reminders, () => { saveProfileSoon(); render(); }));
  $("acctEmail").textContent = Backend.email() ? `Signed in as ${Backend.email()}` : "";
  $("adminLink").hidden = true; Backend.isAdmin().then(ok => { $("adminLink").hidden = !ok; }).catch(() => {});
  $("deleteConfirm").hidden = true;
  $("closeSettings").focus();
}
function closeSettings() { $("drawer").hidden = true; $("scrim").hidden = true; $("openSettings").focus(); }
$("openSettings").addEventListener("click", openSettings);
$("closeSettings").addEventListener("click", closeSettings);
$("scrim").addEventListener("click", closeSettings);
document.addEventListener("keydown", e => { if (e.key === "Escape" && !$("drawer").hidden) closeSettings(); });
for (const [id, key, lo, hi] of [["setCycle", "cycle_len", 18, 50], ["setPeriod", "period_len", 1, 12]]) {
  $(id).addEventListener("change", e => {
    const v = Math.round(+e.target.value);
    if (!(v >= lo && v <= hi)) { e.target.value = profile[key]; toast(`Enter a number from ${lo} to ${hi}`); return; }
    profile[key] = v; saveProfileSoon(); render();
  });
}
$("savePass").addEventListener("click", async () => {
  const pw = $("newPass").value;
  if (pw.length < 8) { showError("passError", "Use at least 8 characters."); return; }
  showError("passError", ""); $("savePass").disabled = true; $("savePass").textContent = "Saving…";
  try { await Backend.setPassword(pw); $("newPass").value = ""; toast("Password saved. Next time, sign in with your email and password."); }
  catch (e) { showError("passError", authErrorText(e)); }
  $("savePass").disabled = false; $("savePass").textContent = "Save password";
});
$("bcHintBtn").addEventListener("click", () => { openSettings(); $("setBC").scrollIntoView({ block: "center" }); $("setBC").focus({ preventScroll: true }); });
$("setBC").addEventListener("change", e => {
  profile.birth_control = e.target.value; saveProfileSoon(); render();
  toast(HORMONAL.has(profile.birth_control) ? "Fertile-day predictions are hidden while you use hormonal birth control" : "Ovulation and fertile days are now shown");
});
$("exportBtn").addEventListener("click", () => {
  const data = { exported: new Date().toISOString(), profile, days };
  download(`bloom-data-${today}.json`, JSON.stringify(data, null, 2), "application/json");
});
$("signOutBtn").addEventListener("click", async () => {
  const psub = await currentPushSub();
  if (psub) { await Backend.deletePush(psub.endpoint).catch(() => {}); await psub.unsubscribe().catch(() => {}); }
  await Backend.signOut(); cacheClear(); closeSettings(); profile = null; days = {};
  setAuthMode("signin"); $("authCode").hidden = true; $("authStart").hidden = false; show("auth"); toast("Signed out");
});
$("deleteBtn").addEventListener("click", () => { $("deleteConfirm").hidden = false; });
$("deleteNo").addEventListener("click", () => { $("deleteConfirm").hidden = true; });
$("deleteYes").addEventListener("click", async () => {
  try { await Backend.deleteAccount(); cacheClear(); closeSettings(); profile = null; days = {}; setAuthMode("create"); $("authCode").hidden = true; $("authStart").hidden = false; show("auth"); toast("Your account and data were deleted"); }
  catch (e) { toast("Couldn't delete your account. Try again in a moment."); }
});

// =====================================================================
// Install as an app (home screen)
// =====================================================================
const UA = navigator.userAgent;
const isStandalone = () => matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
const isIOS = /iphone|ipad|ipod/i.test(UA) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
const isInApp = /Instagram|FBAN|FBAV|TikTok|musical_ly|Bytedance|Snapchat|Twitter|Line\//i.test(UA);
let installEvt = null, iosStepsShown = false;
addEventListener("beforeinstallprompt", e => { e.preventDefault(); installEvt = e; updateInstallUI(); });
addEventListener("appinstalled", () => { installEvt = null; toast("Bloom is on your home screen 🌸"); updateInstallUI(); });
const installDismissed = () => { try { return localStorage.getItem("bloom-install-dismissed") === "1"; } catch { return false; } };
const isAndroid = /Android/i.test(UA);
const isSamsung = /SamsungBrowser/i.test(UA), isFirefoxA = /Firefox/i.test(UA) && isAndroid;
let androidStepsShown = false;
function installCopy() {
  if (installEvt) return { how: "Open it like an app, in one tap.", btn: "Install", set: "Add Bloom to your home screen so it opens like an app.", action: "prompt" };
  if (isInApp && isAndroid) return { how: "TikTok, Instagram and WhatsApp can't install apps. Open Bloom in Chrome, then install it there.", btn: "Open in Chrome",
    set: "You're in an in-app browser. Tap “Open in Chrome”, or tap ⋮ and choose “Open in browser”, then install.", action: "chrome" };
  if (isInApp) return { how: isIOS ? "Open this page in Safari first, then tap Share → Add to Home Screen." : "Open this page in your phone's browser first, then install.", btn: "Got it",
    set: isIOS ? "You're in an in-app browser. Tap ⋯ and choose “Open in Safari”, then Share → Add to Home Screen." : "You're in an in-app browser. Open this page in your phone's browser, then install.", action: "dismiss" };
  if (isIOS) return { how: iosStepsShown ? "1. Tap the Share button (square with an arrow) at the bottom of Safari. 2. Choose “Add to Home Screen”." : "Open it like an app from your home screen.",
    btn: iosStepsShown ? "Got it" : "Show me", set: "On iPhone: tap the Share button at the bottom of Safari, then “Add to Home Screen”.", action: "ios" };
  if (isAndroid) {
    const steps = isSamsung ? "Tap ☰ (bottom right), then “Add page to” → “Home screen”."
      : isFirefoxA ? "Tap ⋮ (top right), then “Install” or “Add to Home screen”."
      : "Tap ⋮ (top right in Chrome), then “Install app” or “Add to Home screen”.";
    return { how: androidStepsShown ? steps : "Open it like an app from your home screen.", btn: androidStepsShown ? "Got it" : "Show me", set: "On Android: " + steps.charAt(0).toLowerCase() + steps.slice(1), action: "android" };
  }
  return null;
}
function updateInstallUI() {
  const c = isStandalone() ? null : installCopy();
  $("installCard").hidden = !c || installDismissed();
  $("installSec").hidden = !c;
  $("installWelcome").hidden = !c;
  if (!c) return;
  $("installHow").textContent = c.how; $("installBtn").textContent = c.btn;
  $("installSecHow").textContent = c.set; $("installBtn2").hidden = !installEvt; $("installBtn2").textContent = "Install Bloom";
  $("installWelcomeHow").textContent = c.action === "prompt" ? "Add Bloom to your home screen in one tap." : c.set;
  $("installWelcomeBtn").textContent = c.action === "prompt" ? "Install" : c.action === "chrome" ? "Open in Chrome" : "";
  $("installWelcomeBtn").hidden = !(c.action === "prompt" || c.action === "chrome");
}
function openInChrome() {
  const target = location.host + location.pathname;
  location.href = "intent://" + target + "#Intent;scheme=https;package=com.android.chrome;end";
}
async function doInstall() {
  const c = installCopy(); if (!c) return;
  if (c.action === "prompt") {
    const evt = installEvt; installEvt = null;
    try { evt.prompt(); const choice = await evt.userChoice; if (choice && choice.outcome === "dismissed") toast("No problem. You can install Bloom later from ⋮ → Install app."); } catch {}
    updateInstallUI(); return;
  }
  if (c.action === "chrome") { openInChrome(); return; }
  if (c.action === "ios" && !iosStepsShown) { iosStepsShown = true; updateInstallUI(); return; }
  if (c.action === "android" && !androidStepsShown) { androidStepsShown = true; updateInstallUI(); return; }
  dismissInstall();
}
function dismissInstall() { try { localStorage.setItem("bloom-install-dismissed", "1"); } catch {} $("installCard").hidden = true; }
$("installBtn").addEventListener("click", doInstall);
$("installBtn2").addEventListener("click", doInstall);
$("installWelcomeBtn").addEventListener("click", doInstall);
$("installDismiss").addEventListener("click", dismissInstall);
if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost")) navigator.serviceWorker.register("/sw.js").catch(() => {});

// =====================================================================
// Push notifications
// =====================================================================
const pushSupported = () => "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
const b64ToBytes = s => { const p = "=".repeat((4 - s.length % 4) % 4), b = atob((s + p).replace(/-/g, "+").replace(/_/g, "/")); return Uint8Array.from(b, c => c.charCodeAt(0)); };
async function currentPushSub() {
  if (!pushSupported()) return null;
  try { const reg = await navigator.serviceWorker.getRegistration(); return reg ? await reg.pushManager.getSubscription() : null; } catch { return null; }
}
async function renderPush() {
  const btn = $("pushBtn"), test = $("pushTest"), st = $("pushStatus");
  if (!btn) return;
  const time = (profile && profile.reminders && profile.reminders.time) || "09:00";
  if (!pushSupported()) {
    btn.hidden = true; test.hidden = true;
    st.textContent = isIOS && !isStandalone() ? "On iPhone, add Bloom to your home screen first, then open it from there to turn on notifications." : "This browser can't show notifications. Try Chrome on Android, or Bloom from your iPhone home screen.";
    return;
  }
  if (Notification.permission === "denied") { btn.hidden = true; test.hidden = true; st.textContent = "Notifications are blocked for Bloom. Allow them in your phone or browser settings, then come back."; return; }
  const sub = await currentPushSub();
  btn.hidden = false;
  if (sub && Notification.permission === "granted" && profile && !offlineMode) {
    // make sure the server has this phone for the account signed in now
    Backend.savePush(sub, Intl.DateTimeFormat().resolvedOptions().timeZone || "Africa/Lagos").catch(() => {});
  }
  if (sub && Notification.permission === "granted") { btn.textContent = "Turn off"; btn.classList.remove("primary"); test.hidden = false; st.textContent = `On. Your reminders arrive at ${time} on this phone.`; }
  else { btn.textContent = "Turn on notifications"; btn.classList.add("primary"); test.hidden = true; st.textContent = `Get your reminders as notifications on this phone, at ${time}.`; }
}
$("pushBtn").addEventListener("click", async () => {
  const btn = $("pushBtn"); btn.disabled = true;
  try {
    const existing = await currentPushSub();
    if (existing && Notification.permission === "granted") {
      await Backend.deletePush(existing.endpoint).catch(() => {}); await existing.unsubscribe().catch(() => {});
      toast("Notifications turned off on this phone");
    } else {
      const perm = await Notification.requestPermission();
      if (perm !== "granted") { toast(perm === "denied" ? "Notifications are blocked. You can allow them in your phone settings." : "Notifications weren't turned on."); }
      else {
        const reg = await navigator.serviceWorker.ready;
        const sub = existing || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToBytes(CFG.VAPID_PUBLIC_KEY) });
        try { await Backend.savePush(sub, Intl.DateTimeFormat().resolvedOptions().timeZone || "Africa/Lagos"); }
        catch (e) { await sub.unsubscribe().catch(() => {}); throw e; }
        toast("Notifications are on 🌸");
      }
    }
  } catch (e) { toast("Couldn't change notifications. Check your connection and try again."); }
  btn.disabled = false; renderPush();
});
$("pushTest").addEventListener("click", async () => {
  const t = $("pushTest"); t.disabled = true; t.textContent = "Sending…";
  try { await Backend.testPush(); toast("Test sent. It should arrive in a few seconds."); }
  catch (e) { toast(e.message || "The test notification couldn't be sent."); }
  t.disabled = false; t.textContent = "Send me a test";
});

// =====================================================================
// Boot
// =====================================================================
setAuthMode("create");
// What the sign-in link left in the address bar, read before the library tidies it away
const arrival = (() => {
  const h = new URLSearchParams(location.hash.slice(1)), q = new URLSearchParams(location.search);
  return { error: h.get("error_description") || q.get("error_description"), code: q.get("code"), token: h.has("access_token") };
})();
(async () => {
  let user = null;
  try { user = await Backend.session(); } catch {}
  if (location.search || location.hash) history.replaceState(null, "", location.pathname);
  if (!user && (arrival.error || arrival.code)) {
    await splashDone; hideSplash();
    setAuthMode("signin"); show("auth");
    showError("authError", arrival.error && /expired|invalid/i.test(arrival.error)
      ? "That sign-in link has expired or was already used. Enter your email to get a new one."
      : "That sign-in link couldn't be used here. Enter your email below to get a new one. Links now work in any browser.");
    return;
  }
  await splashDone;
  hideSplash();
  const saved = cacheLoad();
  updateInstallUI();
  if (user) await afterSignIn();
  else if (saved && saved.profile && !navigator.onLine) openFromCache(saved);
  else show("welcome");
  Backend.onAuth(u => { if (u && !holdAuth && $("app").hidden && $("setup").hidden && $("prep").hidden) afterSignIn(); });
})();
})();
