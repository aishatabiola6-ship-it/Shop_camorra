import { AnimatePresence, m } from "motion/react";
import { useEffect, useMemo, useRef, useState } from "react";
import { BellRing, Camera, Check, Droplets, FlaskConical, Flame, Moon, PackageOpen, Plus, RefreshCcw, Search, ShieldCheck, ShoppingBag, Sparkles, Sun, Trash2, UserRound, Waves, X } from "lucide-react";
import { toast } from "sonner";
import { useApp } from "@/lib/state";
import { sb } from "@/lib/api";
import { cn, dayShort, thumbOf } from "@/lib/utils";
import {
  KINDS, FACE_CATS, addCustom, addProduct, addStarter, applyPro, dayScore, daysLeft, deletePhoto, getPhoto, isDone, kindOf, lastDays, nowWhen,
  patchStep, reminderFile, removeStep, routine, savePhoto, sorted, stepsFor, streak, toggleDone, today, useRoutine,
  type Check as CheckT, type Kind, type Step, type When,
} from "@/lib/routine";
import { Sheet } from "./ui/sheet";
import { Button } from "./ui/button";
import { Input, Select, Textarea } from "./ui/input";

type Pro = { code: string; at: string; note: string | null; steps: { kind: Kind; name: string; pid?: string | null; am: boolean; pm: boolean; note?: string | null }[] };
const ICON: Record<Kind, typeof Sun> = { cleanse: Droplets, tone: Waves, treat: FlaskConical, moisturise: Sparkles, protect: ShieldCheck, other: PackageOpen };
const TABS = [["today", "Today"], ["routine", "My routine"], ["progress", "Progress"]] as const;
type Tab = (typeof TABS)[number][0];

export function RoutineSheet() {
  const { sheet, setSheet, bookings } = useApp();
  const open = sheet === "routine";
  const r = useRoutine();
  const [tab, setTab] = useState<Tab>("today");
  const [pro, setPro] = useState<Pro | null>(null);

  // a routine from the esthetician, if any paid booking on this phone has one
  useEffect(() => {
    if (!open) return;
    const codes = bookings.filter((b) => b.paid).map((b) => b.code);
    if (!codes.length) return;
    let live = true;
    Promise.all(codes.map((c) => sb.rpc<{ steps: Pro["steps"]; note: string | null; updated_at: string } | null>("mma_get_routine", { p_code: c }).then((x) => (x.data ? { ...x.data, code: c } : null))))
      .then((rs) => {
        const best = rs.filter(Boolean).sort((a, b) => (a!.updated_at < b!.updated_at ? 1 : -1))[0];
        if (live && best && best.steps?.length) setPro({ code: best.code, at: best.updated_at, note: best.note, steps: best.steps });
      });
    return () => { live = false; };
  }, [open, bookings]);
  useEffect(() => { if (open && !r.steps.length) setTab("today"); }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  const newPro = pro && (!r.pro || r.pro.code !== pro.code || r.pro.at !== pro.at) ? pro : null;

  return (
    <Sheet open={open} onOpenChange={(o) => setSheet(o ? "routine" : null)} title="My routine">
      <div role="tablist" aria-label="Routine" className="sticky -top-5 z-10 -mx-5 -mt-5 mb-5 flex gap-1 border-b border-line bg-cream/95 px-5 pb-3 pt-4 backdrop-blur">
        {TABS.map(([id, t]) => (
          <button key={id} role="tab" aria-selected={tab === id} onClick={() => setTab(id)}
            className={cn("flex-1 rounded-full py-2 text-sm font-semibold transition", tab === id ? "bg-ink text-cream" : "text-ink/60 hover:bg-ink/5")}>{t}</button>
        ))}
      </div>
      {newPro && <ProBanner pro={newPro} replacing={r.steps.length > 0} />}
      {tab === "today" && <Today goTo={setTab} pro={newPro} />}
      {tab === "routine" && <Edit pro={pro && r.pro?.code === pro.code ? pro : null} />}
      {tab === "progress" && <Progress />}
    </Sheet>
  );
}

function ProBanner({ pro, replacing }: { pro: Pro; replacing: boolean }) {
  return (
    <m.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} className="mb-5 rounded-3xl bg-moss p-5 text-cream" data-testid="pro-banner">
      <span className="flex items-center gap-2 text-[0.68rem] font-bold uppercase tracking-[0.2em] text-cream/70"><UserRound className="size-3.5" /> From your esthetician</span>
      <b className="mt-2 block font-serif text-2xl font-normal">Your routine is ready</b>
      <p className="mt-1 text-sm text-cream/75">{pro.steps.length} steps chosen for your skin after your consultation.{pro.note ? ` “${pro.note}”` : ""}</p>
      <Button variant="light" size="sm" className="mt-4" onClick={() => { applyPro(pro.code, pro.at, pro.steps); toast.success("Your esthetician's routine is set"); }}>
        <Check /> {replacing ? "Use this routine instead" : "Use this routine"}
      </Button>
    </m.div>
  );
}

/* ===== Today ===== */
function Today({ goTo, pro }: { goTo: (t: Tab) => void; pro: Pro | null }) {
  const r = useRoutine();
  const { byId, add } = useApp();
  const [w, setW] = useState<When>(nowWhen);
  const steps = stepsFor(r, w);
  const doneN = steps.filter((s) => isDone(r, s.id, w)).length;
  const all = steps.length > 0 && doneN === steps.length;
  const st = streak(r);
  const low = r.steps.filter((s) => { const d = daysLeft(s); return d != null && d <= 10; });
  const lastCheck = r.checks[0]?.day;
  const checkDue = !lastCheck || (new Date(today()).getTime() - new Date(lastCheck).getTime()) / 864e5 >= 7;

  if (!r.steps.length) return <Empty goTo={goTo} hasPro={!!pro} />;

  return (
    <div className="grid gap-5">
      <div className="grid grid-cols-2 gap-1 rounded-full bg-sand/70 p-1">
        {(["am", "pm"] as When[]).map((x) => (
          <button key={x} onClick={() => setW(x)} aria-pressed={w === x}
            className={cn("flex items-center justify-center gap-2 rounded-full py-2.5 text-sm font-semibold transition", w === x ? "bg-paper shadow-sm" : "text-ink/55")}>
            {x === "am" ? <Sun className="size-4 text-clay" /> : <Moon className="size-4 text-moss" />}{x === "am" ? "Morning" : "Night"}
          </button>
        ))}
      </div>

      <div className="flex items-center gap-4 rounded-3xl bg-paper p-4 ring-1 ring-line">
        <Ring value={steps.length ? doneN / steps.length : 0} label={`${doneN}/${steps.length}`} />
        <div className="min-w-0 flex-1">
          <b className="block font-serif text-xl font-normal">{all ? (w === "am" ? "Morning done ☀️" : "Night done 🌙") : w === "am" ? "Morning routine" : "Night routine"}</b>
          <p className="text-sm text-muted">{all ? "Your skin thanks you. See you " + (w === "am" ? "tonight." : "tomorrow.") : `${steps.length - doneN} step${steps.length - doneN === 1 ? "" : "s"} to go`}</p>
          <div className="mt-2 flex items-center gap-3">
            <span className="flex items-center gap-1 text-xs font-bold text-clay" data-testid="streak"><Flame className="size-3.5" />{st} day{st === 1 ? "" : "s"} in a row</span>
            <Week />
          </div>
        </div>
      </div>

      <ol className="grid gap-2.5" data-testid="checklist">
        {steps.map((s, i) => {
          const done = isDone(r, s.id, w), p = s.pid ? byId(s.pid) : undefined, Icon = ICON[s.kind];
          return (
            <li key={s.id}>
              <button onClick={() => { toggleDone(s.id, w); if (!done && doneN + 1 === steps.length) toast.success(w === "am" ? "Morning routine done ✨" : "Night routine done ✨"); }}
                aria-pressed={done} className={cn("flex w-full items-center gap-3 rounded-3xl p-3 text-left ring-1 transition active:scale-[.99]", done ? "bg-moss/[.07] ring-moss/25" : "bg-paper ring-line hover:ring-ink/20")}>
                <span className={cn("grid size-9 shrink-0 place-items-center rounded-full border-2 text-sm font-bold transition", done ? "border-moss bg-moss text-cream" : "border-line text-muted")}>
                  <AnimatePresence mode="wait" initial={false}>
                    {done ? <m.span key="y" initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: "spring", stiffness: 500, damping: 22 }}><Check className="size-4" /></m.span> : <m.span key="n">{i + 1}</m.span>}
                  </AnimatePresence>
                </span>
                {p ? <img src={thumbOf(p)} alt="" className="size-12 shrink-0 rounded-2xl object-cover" /> : <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-blush/60 text-clay"><Icon className="size-5" /></span>}
                <span className="min-w-0 flex-1">
                  <small className="block text-[0.65rem] font-bold uppercase tracking-[0.16em] text-clay">{kindOf(s.kind).label}</small>
                  <b className={cn("line-clamp-2 text-sm font-semibold leading-snug", done && "text-ink/50 line-through decoration-ink/30")}>{s.name}</b>
                  {(s.note || (s.kind === "protect" && w === "am")) && <small className="mt-0.5 block text-xs text-muted">{s.note || "Two finger-lengths. Reapply every 2–3 hours outdoors."}</small>}
                </span>
              </button>
            </li>
          );
        })}
        {!steps.length && <p className="rounded-3xl border border-dashed border-line p-5 text-center text-sm text-muted">No {w === "am" ? "morning" : "night"} steps yet. <button className="font-semibold text-clay underline" onClick={() => goTo("routine")}>Add some</button></p>}
      </ol>

      {low.map((s) => {
        const p = s.pid ? byId(s.pid) : undefined, d = daysLeft(s)!;
        return (
          <div key={s.id} className="flex items-center gap-3 rounded-3xl border border-dashed border-clay/40 bg-blush/30 p-4 text-sm" data-testid="low">
            <RefreshCcw className="size-5 shrink-0 text-clay" />
            <span className="flex-1"><b className="font-semibold">{s.name}</b> may be running low{d > 0 ? ` (about ${d} days left)` : ""}.</span>
            <div className="flex shrink-0 flex-col gap-1.5">
              {p && p.stock > 0 && <Button size="sm" onClick={() => { add(p.id); patchStep(s.id, { started: today() }); }}><ShoppingBag /> Reorder</Button>}
              <button className="text-xs font-semibold text-muted underline" onClick={() => patchStep(s.id, { started: today() })}>I opened a new one</button>
            </div>
          </div>
        );
      })}

      {checkDue && (
        <button onClick={() => goTo("progress")} className="flex items-center gap-3 rounded-3xl bg-ink p-4 text-left text-cream">
          <span className="grid size-10 place-items-center rounded-full bg-cream/10"><Camera className="size-5" /></span>
          <span className="flex-1"><b className="block font-serif text-lg font-normal">How's your skin this week?</b><small className="text-cream/65">A 20-second check-in. Watch your progress over 4–6 weeks.</small></span>
        </button>
      )}
    </div>
  );
}

function Ring({ value, label }: { value: number; label: string }) {
  const c = 2 * Math.PI * 26;
  return (
    <span className="relative grid size-16 shrink-0 place-items-center">
      <svg viewBox="0 0 64 64" className="absolute inset-0 -rotate-90"><circle cx="32" cy="32" r="26" fill="none" stroke="var(--color-sand)" strokeWidth="7" />
        <m.circle cx="32" cy="32" r="26" fill="none" stroke="var(--color-moss)" strokeWidth="7" strokeLinecap="round" strokeDasharray={c} animate={{ strokeDashoffset: c * (1 - value) }} initial={false} transition={{ type: "spring", stiffness: 120, damping: 20 }} /></svg>
      <b className="font-serif text-lg font-normal">{label}</b>
    </span>
  );
}
function Week() {
  const r = useRoutine();
  return (
    <span className="flex gap-1" aria-label="Last 7 days">
      {lastDays(7).map((d) => { const s = dayScore(r, d); return <span key={d} title={dayShort(d)} className={cn("size-2.5 rounded-full", s >= 1 ? "bg-moss" : s > 0 ? "bg-moss/40" : "bg-ink/10", d === today() && "ring-2 ring-clay/40 ring-offset-1 ring-offset-paper")} />; })}
    </span>
  );
}

function Empty({ goTo, hasPro }: { goTo: (t: Tab) => void; hasPro: boolean }) {
  const r = useRoutine();
  const { byId } = useApp();
  const bought = r.bought.map(byId).filter((p) => p && FACE_CATS.includes(p.cat));
  return (
    <div className="text-center">
      <div className="mx-auto mb-5 grid size-20 place-items-center rounded-full bg-blush/60"><Sparkles className="size-8 text-clay" /></div>
      <h3 className="text-3xl">Build your routine</h3>
      <p className="mx-auto mt-2 max-w-[340px] text-muted">Tick it off morning and night, get reminders, and watch your skin change over 4 to 6 weeks.</p>
      {hasPro && <p className="mt-4 text-sm font-semibold text-moss">Your esthetician's routine is waiting above ↑</p>}
      <div className="mt-6 grid gap-2.5 text-left">
        {bought.length > 0 && (
          <button onClick={() => { let n = 0; bought.forEach((p) => { if (addProduct(p!)) n++; }); toast.success(`${n} product${n === 1 ? "" : "s"} added to your routine`); }} className="flex items-center gap-3 rounded-3xl bg-paper p-4 text-left ring-1 ring-line hover:ring-ink/25">
            <ShoppingBag className="size-5 text-clay" /><span className="flex-1"><b className="block text-sm">Use what I bought</b><small className="text-muted">{bought.length} product{bought.length === 1 ? "" : "s"} from your orders</small></span>
          </button>
        )}
        <button onClick={() => { addStarter(); toast.success("Basic routine added. Swap in your own products any time."); }} className="flex items-center gap-3 rounded-3xl bg-paper p-4 text-left ring-1 ring-line hover:ring-ink/25" data-testid="starter">
          <Sun className="size-5 text-clay" /><span className="flex-1"><b className="block text-sm">Start with the basics</b><small className="text-muted">Cleanse, treat, moisturise, and sunscreen in the morning</small></span>
        </button>
        <button onClick={() => goTo("routine")} className="flex items-center gap-3 rounded-3xl bg-paper p-4 text-left ring-1 ring-line hover:ring-ink/25">
          <Plus className="size-5 text-clay" /><span className="flex-1"><b className="block text-sm">Pick my own products</b><small className="text-muted">From our shop, or things you already own</small></span>
        </button>
      </div>
    </div>
  );
}

/* ===== My routine (edit) ===== */
function Edit({ pro }: { pro: Pro | null }) {
  const r = useRoutine();
  const { byId } = useApp();
  const [adding, setAdding] = useState(false);
  return (
    <div className="grid gap-6">
      {pro?.note && <p className="rounded-3xl bg-moss/[.07] p-4 text-sm"><b className="mb-1 flex items-center gap-1.5 text-moss"><UserRound className="size-4" /> Your esthetician's note</b>{pro.note}</p>}
      {(["am", "pm"] as When[]).map((w) => (
        <section key={w}>
          <h4 className="mb-2.5 flex items-center gap-2 font-sans text-xs font-bold uppercase tracking-[0.18em] text-muted">{w === "am" ? <Sun className="size-3.5 text-clay" /> : <Moon className="size-3.5 text-moss" />}{w === "am" ? "Morning" : "Night"}</h4>
          <div className="grid gap-2">
            {stepsFor(r, w).map((s) => <StepRow key={s.id + w} s={s} p={s.pid ? byId(s.pid) : undefined} />)}
            {!stepsFor(r, w).length && <p className="text-sm text-muted">Nothing here yet.</p>}
          </div>
        </section>
      ))}
      {sorted(r.steps).filter((s) => !s.am && !s.pm).length > 0 && (
        <section><h4 className="mb-2.5 font-sans text-xs font-bold uppercase tracking-[0.18em] text-muted">Paused</h4>
          <div className="grid gap-2">{sorted(r.steps).filter((s) => !s.am && !s.pm).map((s) => <StepRow key={s.id} s={s} p={s.pid ? byId(s.pid) : undefined} />)}</div></section>
      )}
      {adding ? <Adder onClose={() => setAdding(false)} /> : <Button variant="outline" onClick={() => setAdding(true)} data-testid="add-step"><Plus /> Add a step</Button>}
      <Reminders />
    </div>
  );
}
function StepRow({ s, p }: { s: Step; p?: ReturnType<ReturnType<typeof useApp>["byId"]> }) {
  const Icon = ICON[s.kind];
  return (
    <div className="flex items-center gap-3 rounded-3xl bg-paper p-3 ring-1 ring-line">
      {p ? <img src={thumbOf(p)} alt="" className="size-11 shrink-0 rounded-2xl object-cover" /> : <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-blush/60 text-clay"><Icon className="size-4" /></span>}
      <span className="min-w-0 flex-1"><small className="text-[0.62rem] font-bold uppercase tracking-[0.16em] text-clay">{kindOf(s.kind).label}</small><b className="line-clamp-1 text-sm font-semibold">{s.name}</b></span>
      <span className="flex gap-1">
        {(["am", "pm"] as When[]).map((w) => (
          <button key={w} aria-pressed={s[w]} aria-label={`${w === "am" ? "Morning" : "Night"}: ${s.name}`} onClick={() => patchStep(s.id, { [w]: !s[w] })}
            className={cn("grid size-8 place-items-center rounded-full border transition", s[w] ? "border-ink bg-ink text-cream" : "border-line text-muted")}>
            {w === "am" ? <Sun className="size-3.5" /> : <Moon className="size-3.5" />}
          </button>
        ))}
      </span>
      <button aria-label={`Remove ${s.name}`} onClick={() => { removeStep(s.id); toast("Removed from your routine", { action: { label: "Undo", onClick: () => routine.update((r) => ({ steps: [...r.steps, s] })) } }); }} className="p-1 text-muted hover:text-red-700"><Trash2 className="size-4" /></button>
    </div>
  );
}
function Adder({ onClose }: { onClose: () => void }) {
  const { products } = useApp();
  const r = useRoutine();
  const [q, setQ] = useState("");
  const [own, setOwn] = useState(""); const [kind, setKind] = useState<Kind>("moisturise");
  const list = useMemo(() => {
    const t = q.trim().toLowerCase();
    const face = products.filter((p) => FACE_CATS.includes(p.cat) && !r.steps.some((s) => s.pid === p.id));
    const bought = face.filter((p) => r.bought.includes(p.id));
    const rest = face.filter((p) => !r.bought.includes(p.id) && (!t || [p.name, p.brand, p.cat].join(" ").toLowerCase().includes(t)));
    return { bought: t ? bought.filter((p) => [p.name, p.brand].join(" ").toLowerCase().includes(t)) : bought, rest: rest.slice(0, t ? 30 : 8) };
  }, [q, products, r]);
  const Row = ({ p }: { p: (typeof products)[number] }) => (
    <button onClick={() => { addProduct(p); toast.success(`${p.name} added`); }} className="flex items-center gap-3 rounded-2xl p-2 text-left hover:bg-sand/50">
      <img src={thumbOf(p)} alt="" className="size-11 rounded-xl object-cover" />
      <span className="min-w-0 flex-1"><small className="text-[0.62rem] font-bold uppercase tracking-[0.14em] text-muted">{p.brand} · {p.cat}</small><b className="line-clamp-1 text-sm font-semibold">{p.name}</b></span>
      <Plus className="size-4 text-clay" />
    </button>
  );
  return (
    <div className="rounded-3xl bg-paper p-4 ring-1 ring-line">
      <div className="mb-3 flex items-center justify-between"><b className="font-serif text-xl font-normal">Add a step</b><button onClick={onClose} aria-label="Done adding" className="grid size-8 place-items-center rounded-full hover:bg-ink/5"><X className="size-4" /></button></div>
      <div className="relative"><Search className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-muted" /><Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search our products" className="pl-10" /></div>
      {list.bought.length > 0 && <><p className="mb-1 mt-4 text-xs font-bold uppercase tracking-[0.16em] text-muted">From your orders</p><div className="grid">{list.bought.map((p) => <Row key={p.id} p={p} />)}</div></>}
      <p className="mb-1 mt-4 text-xs font-bold uppercase tracking-[0.16em] text-muted">{q ? "Results" : "Popular"}</p>
      <div className="grid">{list.rest.map((p) => <Row key={p.id} p={p} />)}{!list.rest.length && <p className="p-2 text-sm text-muted">No matches.</p>}</div>
      <p className="mb-2 mt-5 text-xs font-bold uppercase tracking-[0.16em] text-muted">Something you already own</p>
      <form className="grid gap-2 sm:grid-cols-[1fr_140px_auto]" onSubmit={(e) => { e.preventDefault(); if (own.trim().length < 2) return; addCustom(own, kind); toast.success(`${own.trim()} added`); setOwn(""); }}>
        <Input value={own} onChange={(e) => setOwn(e.target.value)} placeholder="e.g. CeraVe cleanser" />
        <Select value={kind} onChange={(e) => setKind(e.target.value as Kind)} aria-label="Step">{KINDS.map((k) => <option key={k.id} value={k.id}>{k.label}</option>)}</Select>
        <Button type="submit" className="h-12">Add</Button>
      </form>
    </div>
  );
}
function Reminders() {
  const r = useRoutine();
  return (
    <section className="rounded-3xl bg-sand/50 p-4">
      <b className="flex items-center gap-2 text-sm"><BellRing className="size-4 text-clay" /> Reminders</b>
      <p className="mt-1 text-xs text-muted">Add two daily reminders to your phone's calendar. They'll pop up even when this site is closed.</p>
      <div className="mt-3 grid grid-cols-2 gap-2">
        {(["am", "pm"] as When[]).map((w) => (
          <label key={w} className="grid gap-1 text-xs font-semibold text-ink/70">{w === "am" ? "Morning" : "Night"}
            <Input type="time" value={r.times[w]} onChange={(e) => routine.update((x) => ({ times: { ...x.times, [w]: e.target.value || x.times[w] } }))} className="h-11" />
          </label>
        ))}
      </div>
      <Button size="sm" className="mt-3" onClick={() => { reminderFile(r); toast("Open the file to add the reminders to your calendar"); }}><BellRing /> Add to my calendar</Button>
    </section>
  );
}

/* ===== Progress ===== */
const METRICS = [
  ["breakouts", "Breakouts", ["None", "A few", "Some", "Many", "Lots"]],
  ["dryness", "Dryness", ["None", "A little", "Some", "Dry", "Very dry"]],
  ["oiliness", "Oiliness", ["None", "A little", "Some", "Oily", "Very oily"]],
  ["glow", "Glow", ["Dull", "A bit dull", "Okay", "Bright", "Glowing"]],
] as const;
type Metric = (typeof METRICS)[number][0];

function Progress() {
  const r = useRoutine();
  const t = today();
  const existing = r.checks.find((c) => c.day === t);
  const [v, setV] = useState<Record<Metric, number>>(() => existing ? { breakouts: existing.breakouts, dryness: existing.dryness, oiliness: existing.oiliness, glow: existing.glow } : { breakouts: 3, dryness: 3, oiliness: 3, glow: 3 });
  const [note, setNote] = useState(existing?.note ?? "");
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  useEffect(() => { if (existing?.photo) getPhoto(t).then(setPreview); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  async function save() {
    let photo = existing?.photo ?? false;
    if (file) { try { await savePhoto(t, file); photo = true; } catch { toast("Couldn't save the photo on this phone"); } }
    const c: CheckT = { day: t, ...v, note: note.trim() || undefined, photo };
    routine.update((x) => ({ checks: [c, ...x.checks.filter((y) => y.day !== t)].slice(0, 60) }));
    toast.success("Check-in saved"); setFile(null);
  }

  return (
    <div className="grid gap-6">
      <section className="rounded-3xl bg-paper p-4 ring-1 ring-line">
        <b className="block font-serif text-2xl font-normal">How's your skin today?</b>
        <p className="mt-1 text-sm text-muted">Check in once a week, same light if you can. Changes take 4–6 weeks to show.</p>
        <div className="mt-4 grid gap-4">
          {METRICS.map(([k, label, words]) => (
            <div key={k}>
              <div className="mb-1.5 flex justify-between text-sm"><b className="font-semibold">{label}</b><span className="text-muted">{words[v[k] - 1]}</span></div>
              <div className="grid grid-cols-5 gap-1.5" role="radiogroup" aria-label={label}>
                {[1, 2, 3, 4, 5].map((n) => (
                  <button key={n} role="radio" aria-checked={v[k] === n} aria-label={`${label} ${n} of 5`} onClick={() => setV({ ...v, [k]: n })}
                    className={cn("h-9 rounded-xl border text-sm font-semibold transition", v[k] === n ? "border-ink bg-ink text-cream" : "border-line bg-cream/60 text-muted hover:border-ink/30")}>{n}</button>
                ))}
              </div>
            </div>
          ))}
          <Textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Anything new? A product, your period, stress, sleep…" />
          <div className="flex items-center gap-3">
            <input ref={fileRef} type="file" accept="image/*" capture="user" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) { setFile(f); setPreview(URL.createObjectURL(f)); } e.target.value = ""; }} />
            {preview ? <img src={preview} alt="Your photo for today" className="size-16 rounded-2xl object-cover" /> : null}
            <Button variant="outline" size="sm" onClick={() => fileRef.current?.click()}><Camera /> {preview ? "Retake photo" : "Add a photo"}</Button>
            {preview && <button className="text-xs font-semibold text-muted underline" onClick={() => { setFile(null); setPreview(null); if (existing?.photo) { deletePhoto(t); routine.update((x) => ({ checks: x.checks.map((c) => (c.day === t ? { ...c, photo: false } : c)) })); } }}>Remove</button>}
          </div>
          <p className="-mt-2 text-xs text-muted">Photos stay on this phone. They're never uploaded.</p>
          <Button onClick={save} data-testid="save-check"><Check /> {existing ? "Update today's check-in" : "Save check-in"}</Button>
        </div>
      </section>
      {r.checks.length > 0 && <History checks={r.checks} />}
    </div>
  );
}

function History({ checks }: { checks: CheckT[] }) {
  const pts = [...checks].reverse().slice(-12);
  const photos = checks.filter((c) => c.photo);
  const [urls, setUrls] = useState<Record<string, string>>({});
  useEffect(() => { photos.forEach((c) => getPhoto(c.day).then((u) => u && setUrls((x) => ({ ...x, [c.day]: u })))); }, [checks.length]); // eslint-disable-line react-hooks/exhaustive-deps
  const first = photos[photos.length - 1], last = photos[0];
  return (
    <section className="grid gap-4">
      <h4 className="font-sans text-xs font-bold uppercase tracking-[0.18em] text-muted">Your progress</h4>
      {first && last && first !== last && urls[first.day] && urls[last.day] && (
        <div className="grid grid-cols-2 gap-2">
          {[first, last].map((c, i) => <figure key={c.day} className="overflow-hidden rounded-3xl bg-paper ring-1 ring-line"><img src={urls[c.day]} alt="" className="aspect-[4/5] w-full object-cover" /><figcaption className="p-2 text-center text-xs font-semibold">{i ? "Latest" : "First"} · {dayShort(c.day)}</figcaption></figure>)}
        </div>
      )}
      {pts.length > 1 && (
        <div className="grid grid-cols-2 gap-2">
          {METRICS.map(([k, label]) => {
            const ys = pts.map((c) => c[k]), up = k === "glow";
            const d = ys.map((y, i) => `${(i / (ys.length - 1)) * 100},${36 - (y - 1) * 8}`).join(" ");
            const change = ys[ys.length - 1] - ys[0], good = up ? change > 0 : change < 0;
            return (
              <div key={k} className="rounded-2xl bg-paper p-3 ring-1 ring-line">
                <div className="flex justify-between text-xs"><b>{label}</b>{change !== 0 && <span className={good ? "text-moss" : "text-clay"}>{good ? "Better" : "Watch"}</span>}</div>
                <svg viewBox="0 -2 100 42" className="mt-1 h-10 w-full" preserveAspectRatio="none"><polyline points={d} fill="none" stroke={good || change === 0 ? "var(--color-moss)" : "var(--color-clay)"} strokeWidth="2.5" vectorEffect="non-scaling-stroke" strokeLinejoin="round" strokeLinecap="round" /></svg>
              </div>
            );
          })}
        </div>
      )}
      <div className="grid gap-2">
        {checks.slice(0, 8).map((c) => (
          <div key={c.day} className="flex items-center gap-3 rounded-2xl bg-paper p-3 text-sm ring-1 ring-line">
            {urls[c.day] ? <img src={urls[c.day]} alt="" className="size-11 rounded-xl object-cover" /> : <span className="grid size-11 place-items-center rounded-xl bg-sand/70 text-xs font-bold text-muted">{c.day.slice(8)}</span>}
            <span className="flex-1"><b className="block">{dayShort(c.day)}</b><small className="text-muted">Breakouts {c.breakouts} · Dryness {c.dryness} · Oil {c.oiliness} · Glow {c.glow}{c.note ? ` · ${c.note}` : ""}</small></span>
          </div>
        ))}
      </div>
    </section>
  );
}
