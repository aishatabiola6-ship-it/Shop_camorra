// Bloom reminders: sends push notifications at each person's chosen time.
// Runs every hour (pg_cron). For each person whose reminder time matches the current hour in their
// time zone, it works out today's reminders with the same prediction rules as the app and sends them once.
// The app can also call it with the signed-in person's token to send a test notification.
import webpush from "npm:web-push@3.6.7";
import { createClient } from "npm:@supabase/supabase-js@2.45.4";

const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
webpush.setVapidDetails(Deno.env.get("VAPID_SUBJECT") || "https://bloomcycle.pages.dev", Deno.env.get("VAPID_PUBLIC_KEY")!, Deno.env.get("VAPID_PRIVATE_KEY")!);

const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, content-type, apikey, x-client-info", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { "Content-Type": "application/json", ...CORS } });

// ---------- dates as YYYY-MM-DD keys ----------
const DAY = 86400000;
const fromKey = (k: string) => new Date(k + "T00:00:00Z");
const toKey = (d: Date) => d.toISOString().slice(0, 10);
const addDays = (k: string, n: number) => toKey(new Date(fromKey(k).getTime() + n * DAY));
const diff = (a: string, b: string) => Math.round((fromKey(a).getTime() - fromKey(b).getTime()) / DAY);
const short = (k: string) => fromKey(k).toLocaleDateString("en-GB", { timeZone: "UTC", month: "short", day: "numeric" });
const long = (k: string) => fromKey(k).toLocaleDateString("en-GB", { timeZone: "UTC", weekday: "long", month: "short", day: "numeric" });
function localNow(tz: string) {
  let parts: Intl.DateTimeFormatPart[];
  try { parts = new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", hourCycle: "h23" }).formatToParts(new Date()); }
  catch { return localNow("Africa/Lagos"); }
  const g = (t: string) => parts.find(p => p.type === t)!.value;
  return { date: `${g("year")}-${g("month")}-${g("day")}`, hour: +g("hour") };
}

// ---------- the same prediction rules as the app ----------
type Day = { flow?: string; bbt?: number; mucus?: string; lh?: string };
const HORMONAL = new Set(["pill", "hormonal_iud", "implant", "injection", "ring_patch"]);
function detectOvulation(days: Record<string, Day>, start: string, end: string) {
  const ks = Object.keys(days).filter(k => k >= start && k < end).sort();
  const ok = (ov: string) => diff(ov, start) >= 6;
  const temps = ks.filter(k => typeof days[k].bbt === "number").map(k => [k, days[k].bbt as number] as const);
  for (let i = 6; i + 2 < temps.length; i++) {
    const base = Math.max(...temps.slice(i - 6, i).map(t => t[1]));
    if (temps[i][1] > base && temps[i + 1][1] > base && temps[i + 2][1] >= base + 0.2) { const ov = addDays(temps[i][0], -1); if (ok(ov)) return { ov, method: "temp" }; }
  }
  const lh = ks.find(k => days[k].lh === "positive" && ok(addDays(k, 1)));
  if (lh) return { ov: addDays(lh, 1), method: "lh" };
  const peak = ks.filter(k => (days[k].mucus === "eggwhite" || days[k].mucus === "watery") && ok(k)).pop();
  if (peak) return { ov: peak, method: "mucus" };
  return null;
}
// deno-lint-ignore no-explicit-any
function remindersFor(profile: any, days: Record<string, Day>, today: string) {
  const r = Object.assign({ period: true, periodDays: 2, check: true, fertile: true, ovulation: false, lhTest: false, discreet: true }, profile.reminders || {});
  const fert = !HORMONAL.has(profile.birth_control);
  const flowDays = Object.keys(days).filter(k => ["light", "medium", "heavy"].includes(days[k].flow || "")).sort();
  const runs: { start: string; end: string }[] = [];
  for (const k of flowDays) { const last = runs[runs.length - 1]; if (last && diff(k, last.end) <= 2) last.end = k; else runs.push({ start: k, end: k }); }
  const lp = profile.last_period_start;
  if (lp && !runs.some(x => Math.abs(diff(x.start, lp)) < 15)) { runs.push({ start: lp, end: lp }); runs.sort((a, b) => a.start < b.start ? -1 : 1); }
  if (!runs.length) return [];
  const lens = runs.slice(0, -1).map((x, i) => diff(runs[i + 1].start, x.start)).filter(n => n >= 15 && n <= 60).slice(-6);
  const avg = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length;
  const cycleLen = lens.length ? Math.round(avg(lens)) : (profile.cycle_len || 28);
  const ovBy: Record<string, { ov: string; method: string }> = {};
  if (fert) runs.forEach((x, i) => { const end = runs[i + 1] ? runs[i + 1].start : addDays(today, 1); const d = detectOvulation(days, x.start, end); if (d && (!runs[i + 1] || diff(runs[i + 1].start, d.ov) >= 7)) ovBy[x.start] = d; });
  const lut = runs.slice(0, -1).map((x, i) => { const d = ovBy[x.start]; return d && d.method !== "mucus" ? diff(runs[i + 1].start, d.ov) : null; }).filter((n): n is number => !!n && n >= 9 && n <= 18);
  const LUTEAL = lut.length ? Math.round(avg(lut.slice(-6))) : 14;
  const lastStart = runs[runs.length - 1].start, curOv = ovBy[lastStart];
  let nextStart = curOv ? addDays(curOv.ov, LUTEAL) : addDays(lastStart, cycleLen);
  if (diff(nextStart, lastStart) < 15) nextStart = addDays(lastStart, 15);
  const late = Math.max(0, diff(today, nextStart));
  const preds: string[] = []; let st = late > 0 ? addDays(today, 1) : nextStart;
  for (let i = 0; i < 3; i++) { preds.push(st); st = addDays(st, cycleLen); }
  const out: { kind: string; date: string; title: string; body: string }[] = [];
  const curOvDate = curOv ? curOv.ov : addDays(lastStart, diff(nextStart, lastStart) - LUTEAL);
  [lastStart, ...preds].forEach((cs, i) => {
    const ov = i === 0 ? curOvDate : addDays(cs, cycleLen - LUTEAL);
    if (fert && r.lhTest && !(i === 0 && curOv)) out.push({ kind: "lh", date: addDays(ov, -4), title: "Start ovulation tests today", body: "Test once a day, in the afternoon, until you get a positive. Log each result in Bloom." });
    if (fert && r.fertile) out.push({ kind: "fertile", date: addDays(ov, -5), title: profile.goal === "conceive" ? "Your fertile window starts today 🌸" : "Fertile window starts today", body: `Most fertile days run until ${short(addDays(ov, 1))}.` });
    if (fert && r.ovulation) out.push({ kind: "ovulation", date: ov, title: "Estimated ovulation today", body: "This is the peak of your fertile window." });
    if (i > 0) {
      if (r.period) out.push({ kind: "period", date: addDays(cs, -r.periodDays), title: `Period expected in ${r.periodDays} day${r.periodDays > 1 ? "s" : ""}`, body: `Predicted to start ${long(cs)}. Pack your essentials 💕` });
      if (r.check) out.push({ kind: "check", date: cs, title: "Period due today", body: "Log it in Bloom when it starts so your predictions stay accurate." });
    }
  });
  return out.filter(x => x.date === today).map(x => r.discreet ? { ...x, title: "Bloom", body: "You have a new reminder. Open Bloom to see it 🌸" } : x);
}

// ---------- sending ----------
type Sub = { endpoint: string; user_id: string; p256dh: string; auth: string; tz: string };
async function send(subs: Sub[], title: string, body: string) {
  let sent = 0;
  for (const s of subs) {
    try { await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify({ title, body, url: "/" }), { TTL: 60 * 60 * 12 }); sent++; }
    catch (e) { const code = (e as { statusCode?: number }).statusCode; if (code === 404 || code === 410) await db.from("push_subscriptions").delete().eq("endpoint", s.endpoint); }
  }
  return sent;
}

Deno.serve(async req => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  const isCron = req.headers.get("x-cron-secret") === Deno.env.get("CRON_SECRET");
  if (!isCron) {
    // test notification for the signed-in person
    const token = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
    const { data } = await db.auth.getUser(token);
    if (!data?.user) return json({ error: "Sign in to send a test notification." }, 401);
    const { data: subs, error: subErr } = await db.from("push_subscriptions").select("*").eq("user_id", data.user.id);
    if (subErr) return json({ error: "Bloom couldn't check your notification settings. Try again in a moment." }, 500);
    if (!subs?.length) return json({ error: "Notifications aren't turned on for this phone yet." }, 400);
    const n = await send(subs as Sub[], "Bloom", "Notifications are on 🌸 Your reminders will arrive here.");
    return json({ sent: n });
  }
  // diagnostic (timer password only): send to a given subscription and report the push service's answer
  const body = await req.json().catch(() => ({}));
  if (body && body.probe) {
    try { const r = await webpush.sendNotification(body.probe, JSON.stringify({ title: "Bloom", body: "probe" }), { TTL: 60 }); return json({ status: r.statusCode }); }
    catch (e) { const x = e as { statusCode?: number; body?: string }; return json({ status: x.statusCode, body: String(x.body || "").slice(0, 200) }); }
  }
  const { data: subs, error: listErr } = await db.from("push_subscriptions").select("*");
  if (listErr) { console.error("push_subscriptions:", listErr.message); return json({ error: listErr.message }, 500); }
  const byUser = new Map<string, Sub[]>();
  for (const s of (subs || []) as Sub[]) { if (!byUser.has(s.user_id)) byUser.set(s.user_id, []); byUser.get(s.user_id)!.push(s); }
  let total = 0, checked = 0;
  for (const [uid, list] of byUser) {
    const { date, hour } = localNow(list[0].tz);
    const { data: profile } = await db.from("profiles").select("*").eq("id", uid).maybeSingle();
    if (!profile || !profile.onboarded) continue;
    const wantHour = parseInt(String((profile.reminders && profile.reminders.time) || "09:00").slice(0, 2), 10);
    if (hour !== wantHour) continue;
    checked++;
    const since = addDays(date, -400);
    const { data: rows } = await db.from("day_logs").select("day,flow,bbt,mucus,lh").eq("user_id", uid).gte("day", since);
    const days: Record<string, Day> = {};
    for (const x of rows || []) days[x.day] = { flow: x.flow || undefined, bbt: x.bbt != null ? Number(x.bbt) : undefined, mucus: x.mucus || undefined, lh: x.lh || undefined };
    for (const rem of remindersFor(profile, days, date)) {
      const { data: fresh } = await db.from("notifications_sent").upsert({ user_id: uid, kind: rem.kind, for_date: rem.date }, { onConflict: "user_id,kind,for_date", ignoreDuplicates: true }).select();
      if (fresh && fresh.length) total += await send(list, rem.title, rem.body);
    }
  }
  return json({ people: byUser.size, at_reminder_hour: checked, sent: total });
});
