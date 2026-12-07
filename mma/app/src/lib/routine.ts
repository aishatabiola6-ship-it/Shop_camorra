import { useSyncExternalStore } from "react";
import { lagos, ymd, fromYmd, store, type Product } from "./utils";

/* The skincare routine lives on the customer's phone (localStorage); progress photos go in IndexedDB. */

export type Kind = "cleanse" | "tone" | "treat" | "moisturise" | "protect" | "other";
export type When = "am" | "pm";
export type Step = { id: string; kind: Kind; name: string; pid?: string | null; am: boolean; pm: boolean; started?: string; note?: string | null };
export type Check = { day: string; breakouts: number; dryness: number; oiliness: number; glow: number; note?: string; photo?: boolean };
export type Routine = {
  steps: Step[];
  done: Record<string, string[]>;       // "2026-12-06|am" → ids of steps ticked
  checks: Check[];
  times: { am: string; pm: string };
  pro?: { code: string; at: string } | null;   // the esthetician routine this one came from
  bought: string[];                     // product ids from orders on this phone
  begun?: string | null;                // "2026-12-07|pm": when this routine started, so a routine set up at night doesn't ask for that morning
};

export const KINDS: { id: Kind; label: string; hint: string; life: number }[] = [
  { id: "cleanse", label: "Cleanse", hint: "Wash off sweat, sunscreen and dirt", life: 75 },
  { id: "tone", label: "Tone", hint: "Hydrate and prep your skin", life: 75 },
  { id: "treat", label: "Treat", hint: "A serum for your concern", life: 50 },
  { id: "moisturise", label: "Moisturise", hint: "Lock in water, every skin type", life: 60 },
  { id: "protect", label: "Protect", hint: "Sunscreen, every morning", life: 40 },
  { id: "other", label: "Extra", hint: "Masks, lips, body", life: 60 },
];
export const kindOf = (k: Kind) => KINDS.find((x) => x.id === k)!;
const ORDER: Kind[] = ["cleanse", "tone", "treat", "moisturise", "protect", "other"];

export const CAT_KIND: Record<string, Kind> = { Cleansers: "cleanse", Toners: "tone", Serums: "treat", Treatments: "treat", Moisturisers: "moisturise", Sunscreen: "protect" };
export const FACE_CATS = ["Cleansers", "Toners", "Serums", "Treatments", "Moisturisers", "Sunscreen"];

const KEY = "mmaRoutine";
const EMPTY: Routine = { steps: [], done: {}, checks: [], times: { am: "07:00", pm: "21:00" }, pro: null, bought: [] };
let state: Routine = { ...EMPTY, ...store.get<Partial<Routine>>(KEY, {}) };
const subs = new Set<() => void>();
function set(next: Routine) { state = next; store.set(KEY, next); subs.forEach((f) => f()); }
export const routine = {
  get: () => state,
  update(f: (r: Routine) => Partial<Routine>) { set({ ...state, ...f(state) }); },
  subscribe(f: () => void) { subs.add(f); return () => subs.delete(f); },
};
addEventListener("storage", (e) => { if (e.key === KEY) { state = { ...EMPTY, ...store.get<Partial<Routine>>(KEY, {}) }; subs.forEach((f) => f()); } });
export const useRoutine = () => useSyncExternalStore(routine.subscribe, routine.get);

export const today = () => ymd(lagos());
export const nowWhen = (): When => (lagos().getUTCHours() < 15 ? "am" : "pm");
const uid = () => Math.random().toString(36).slice(2, 9);
export const sorted = (steps: Step[]) => [...steps].sort((a, b) => ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind));
export const stepsFor = (r: Routine, w: When) => sorted(r.steps.filter((s) => s[w]));

export function stepFromProduct(p: Product): Step {
  const kind = CAT_KIND[p.cat] ?? "other";
  // sunscreen is for mornings; strong treatments (retinol, acids) are safer at night
  const night = kind === "treat" && /retin|aha|bha|glycolic|lactic|exfoliat|peel/i.test(p.name + " " + (p.description ?? ""));
  return { id: uid(), kind, name: p.name, pid: p.id, am: kind !== "protect" ? !night : true, pm: kind !== "protect", started: today() };
}
const begin = (r: Routine) => (r.steps.length ? r.begun ?? null : `${today()}|${nowWhen()}`);
export function addProduct(p: Product) {
  if (state.steps.some((s) => s.pid === p.id)) return false;
  routine.update((r) => ({ steps: [...r.steps, stepFromProduct(p)], begun: begin(r) }));
  return true;
}
export function addCustom(name: string, kind: Kind) {
  routine.update((r) => ({ steps: [...r.steps, { id: uid(), kind, name: name.trim(), pid: null, am: kind !== "other", pm: kind !== "protect", started: today() }], begun: begin(r) }));
}
export const removeStep = (id: string) => routine.update((r) => ({ steps: r.steps.filter((s) => s.id !== id) }));
export const patchStep = (id: string, p: Partial<Step>) => routine.update((r) => ({ steps: r.steps.map((s) => (s.id === id ? { ...s, ...p } : s)) }));
export const noteBought = (ids: string[]) => routine.update((r) => ({ bought: [...new Set([...ids, ...r.bought])].slice(0, 60) }));

export function toggleDone(id: string, w: When, day = today()) {
  routine.update((r) => {
    const k = `${day}|${w}`, cur = new Set(r.done[k] ?? []);
    cur.has(id) ? cur.delete(id) : cur.add(id);
    const done = { ...r.done, [k]: [...cur] };
    // keep about four months of history
    const cut = ymd(new Date(fromYmd(day).getTime() - 120 * 864e5));
    for (const key of Object.keys(done)) if (key.slice(0, 10) < cut) delete done[key];
    return { done };
  });
}
export const isDone = (r: Routine, id: string, w: When, day = today()) => (r.done[`${day}|${w}`] ?? []).includes(id);

/** 0..1 for one day: share of that day's steps ticked, morning and night together (on the first day, only from when the routine began) */
export function dayScore(r: Routine, day: string) {
  const late = r.begun === `${day}|pm`;
  const am = late ? [] : stepsFor(r, "am"), pm = stepsFor(r, "pm"), total = am.length + pm.length;
  if (!total) return 0;
  const n = am.filter((s) => isDone(r, s.id, "am", day)).length + pm.filter((s) => isDone(r, s.id, "pm", day)).length;
  return n / total;
}
/** days in a row with the whole routine done (today counts once it's finished) */
export function streak(r: Routine) {
  let n = 0, d = today();
  if (dayScore(r, d) < 1) d = ymd(new Date(fromYmd(d).getTime() - 864e5));
  while (dayScore(r, d) >= 1) { n++; d = ymd(new Date(fromYmd(d).getTime() - 864e5)); }
  return n;
}
export const lastDays = (n: number) => Array.from({ length: n }, (_, i) => ymd(new Date(fromYmd(today()).getTime() - (n - 1 - i) * 864e5)));

/** days of product left, roughly, from when it was opened */
export function daysLeft(s: Step) {
  if (!s.pid || !s.started) return null;
  const used = Math.round((fromYmd(today()).getTime() - fromYmd(s.started).getTime()) / 864e5);
  return kindOf(s.kind).life - used;
}

export const STARTER: { kind: Kind; name: string; am: boolean; pm: boolean }[] = [
  { kind: "cleanse", name: "Gentle cleanser", am: true, pm: true },
  { kind: "treat", name: "Serum", am: true, pm: true },
  { kind: "moisturise", name: "Moisturiser", am: true, pm: true },
  { kind: "protect", name: "Sunscreen SPF 30+", am: true, pm: false },
];
export function addStarter() {
  routine.update((r) => ({ steps: [...r.steps, ...STARTER.map((s) => ({ ...s, id: uid(), pid: null, started: today() }))], begun: begin(r) }));
}
export function applyPro(code: string, at: string, steps: { kind: Kind; name: string; pid?: string | null; am: boolean; pm: boolean; note?: string | null }[]) {
  routine.update(() => ({ steps: steps.map((s) => ({ ...s, id: uid(), started: today() })), pro: { code, at }, begun: `${today()}|${nowWhen()}` }));
}

/* ===== reminders: a calendar file with two daily events ===== */
export function reminderFile(r: Routine) {
  const d = today().replace(/-/g, ""), stamp = new Date().toISOString().replace(/[-:]/g, "").slice(0, 15) + "Z";
  const ev = (w: When, title: string) => {
    const [h, m] = r.times[w].split(":");
    return ["BEGIN:VEVENT", `UID:mma-routine-${w}@mma-skin-studio`, `DTSTAMP:${stamp}`, `DTSTART;TZID=Africa/Lagos:${d}T${h}${m}00`, "DURATION:PT10M",
      "RRULE:FREQ=DAILY", `SUMMARY:${title}`, `DESCRIPTION:Open your routine: ${location.origin}${location.pathname}#routine`,
      "BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${title}`, "TRIGGER:PT0M", "END:VALARM", "END:VEVENT"].join("\r\n");
  };
  const ics = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Mma Skin Studio//Routine//EN", "CALSCALE:GREGORIAN",
    "BEGIN:VTIMEZONE", "TZID:Africa/Lagos", "BEGIN:STANDARD", "DTSTART:19700101T000000", "TZOFFSETFROM:+0100", "TZOFFSETTO:+0100", "TZNAME:WAT", "END:STANDARD", "END:VTIMEZONE",
    ev("am", "Morning skincare routine ☀️"), ev("pm", "Night skincare routine 🌙"), "END:VCALENDAR"].join("\r\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([ics], { type: "text/calendar" })); a.download = "mma-routine-reminders.ics";
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}

/* ===== progress photos (IndexedDB, never uploaded) ===== */
function db() {
  return new Promise<IDBDatabase>((ok, bad) => {
    const r = indexedDB.open("mma-routine", 1);
    r.onupgradeneeded = () => r.result.createObjectStore("photos");
    r.onsuccess = () => ok(r.result); r.onerror = () => bad(r.error);
  });
}
export async function savePhoto(day: string, file: Blob) {
  const blob = await shrink(file);
  const d = await db();
  await new Promise<void>((ok, bad) => { const t = d.transaction("photos", "readwrite"); t.objectStore("photos").put(blob, day); t.oncomplete = () => ok(); t.onerror = () => bad(t.error); });
}
export async function getPhoto(day: string): Promise<string | null> {
  try {
    const d = await db();
    const b = await new Promise<Blob | undefined>((ok) => { const q = d.transaction("photos").objectStore("photos").get(day); q.onsuccess = () => ok(q.result); q.onerror = () => ok(undefined); });
    return b ? URL.createObjectURL(b) : null;
  } catch { return null; }
}
export async function deletePhoto(day: string) {
  try { const d = await db(); d.transaction("photos", "readwrite").objectStore("photos").delete(day); } catch { /* nothing saved */ }
}
function shrink(file: Blob) {
  return new Promise<Blob>((ok, bad) => {
    const img = new Image(), url = URL.createObjectURL(file);
    img.onload = () => {
      const s = Math.min(1, 900 / Math.max(img.width, img.height)), c = document.createElement("canvas");
      c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
      c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url);
      c.toBlob((b) => (b ? ok(b) : bad(new Error("photo"))), "image/jpeg", 0.82);
    };
    img.onerror = () => bad(new Error("photo")); img.src = url;
  });
}
