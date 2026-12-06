import { useEffect, useMemo, useState } from "react";
import { Check, Lock, MapPin, MessageCircle, Store, Video } from "lucide-react";
import { useApp, bookDays, freeHours, hourOk, hoursOf, type MyBooking } from "@/lib/state";
import { sb, payWithFlutterwave } from "@/lib/api";
import { PLACES, STUDIO, type PlaceId } from "@/lib/config";
import { cn, dayLong, errKey, fromYmd, hr, money, openWA, store } from "@/lib/utils";
import { Sheet } from "./ui/sheet";
import { Button } from "./ui/button";
import { Field, Input, Textarea } from "./ui/input";
import { CodeCard, Spinner } from "./CodeCard";
import { payMsg } from "./Checkout";

const MODES = [
  { id: "studio", name: "Studio", sub: "Lagos Island or Ikeja", Icon: Store },
  { id: "video", name: "Video call", sub: "WhatsApp or Google Meet", Icon: Video },
  { id: "chat", name: "WhatsApp chat", sub: "Send photos of your skin", Icon: MessageCircle },
] as const;
type Booked = { code: string; day: string; hour: number; mode: string; place: string | null; fee: number; paid: boolean; code_value: number; tx_ref: string };

export function BookSheet() {
  const { sheet, setSheet, settings, slots, loadSlots, bookings, saveBookings } = useApp();
  const open = sheet === "book";
  const [mode, setMode] = useState<string>("studio");
  const [place, setPlace] = useState<PlaceId | null>(null);
  const [day, setDay] = useState<string | null>(null);
  const [hour, setHour] = useState<number | null>(null);
  const [f, setF] = useState({ name: "", phone: "", email: "", note: "" });
  const [bad, setBad] = useState<string[]>([]);
  const [err, setErr] = useState(""); const [busy, setBusy] = useState(false); const [loadErr, setLoadErr] = useState(false);
  const [done, setDone] = useState<Booked | null>(null);

  useEffect(() => {
    if (!open) return;
    setHour(null); setErr(""); setLoadErr(false);
    if (done?.paid) setDone(null);
    const a = store.get<Record<string, string>>("mmaAddr", {});
    setF((x) => ({ ...x, name: x.name || a.name || "", phone: x.phone || a.phone || "", email: x.email || a.email || "" }));
    loadSlots().then((ok) => setLoadErr(!ok));
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  const days = useMemo(() => (slots.loaded ? bookDays(settings, slots) : []), [slots, settings]);
  useEffect(() => { if (days.length && (!day || !days.includes(day))) setDay(days.find((d) => freeHours(settings, slots, d).length) ?? days[0]); }, [days]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (day && hour != null && !freeHours(settings, slots, day).includes(hour)) setHour(null); }, [slots, day]); // eslint-disable-line react-hooks/exhaustive-deps

  const placeObj = PLACES.find((p) => p.id === place);
  const modeObj = MODES.find((m) => m.id === mode)!;
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => { setF({ ...f, [k]: e.target.value }); setBad(bad.filter((b) => b !== k)); };

  async function pay(b: Booked) {
    setBusy(true); setErr("");
    const r = await payWithFlutterwave({ publicKey: settings.flw_public_key, txRef: b.tx_ref, amount: b.fee, title: "Consultation", description: `Skin consultation, ${dayLong(b.day)} at ${hr(b.hour)}`, customer: { name: f.name, email: f.email, phone: f.phone } });
    setBusy(false);
    if (r.ok) {
      const nb = { ...b, paid: true }; setDone(nb);
      saveBookings(store.get<MyBooking[]>("mmaBookings", []).map((x) => (x.code === b.code ? { ...x, paid: true } : x)));
    } else setErr(payMsg(r));
  }

  async function book() {
    if (mode === "studio" && !place) { setErr("Please choose a studio: Lagos Island or Ikeja."); return; }
    if (!day || hour == null) { setErr("Please pick a time."); document.getElementById("bk-slots")?.scrollIntoView({ behavior: "smooth", block: "center" }); return; }
    const b: string[] = [];
    if (f.name.trim().length < 2) b.push("name");
    if (f.phone.replace(/\D/g, "").length < 10) b.push("phone");
    if (settings.pay_live && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(f.email.trim())) b.push("email");
    setBad(b);
    if (b.length) { setErr(b.includes("email") ? "Please add your name, a WhatsApp number and your email for the receipt." : "Please add your name and a phone number we can WhatsApp."); return; }
    setBusy(true); setErr("");
    const { data, error } = await sb.rpc("mma_book", { p_day: day, p_hour: hour, p_mode: mode, p_place: mode === "studio" ? place : null, p_name: f.name.trim(), p_email: f.email.trim(), p_phone: f.phone.trim(), p_concerns: f.note.trim() });
    if (error) {
      setBusy(false);
      const k = errKey(error, ["slot_taken", "too_late", "closed_day", "bad_details", "bad_place"]);
      setErr(k ? ({ slot_taken: "Sorry, someone just booked that time. Please pick another.", too_late: "That time is too soon to book. Please pick a later time.", closed_day: "We're closed that day. Please pick another.", bad_details: "Please check your name and phone number.", bad_place: "Please choose a studio." } as Record<string, string>)[k] : "We couldn't book that. Check your connection and try again.");
      loadSlots(); return;
    }
    const r = data as Booked;
    saveBookings([{ code: r.code, day: r.day, hour: r.hour, mode: r.mode, place: r.place, paid: r.paid, used: false, tx_ref: r.tx_ref, fee: r.fee }, ...bookings]);
    store.set("mmaAddr", { ...store.get("mmaAddr", {}), name: f.name.trim(), phone: f.phone.trim(), email: f.email.trim() });
    setDone(r); loadSlots();
    if (r.paid) { setBusy(false); return; }
    await pay(r);
  }

  const where = (b: Booked) => {
    const pl = PLACES.find((p) => p.id === b.place);
    return b.mode === "studio" ? `Come to our ${pl?.name ?? ""} studio (${pl?.area ?? ""}). We'll send directions on WhatsApp.`
      : b.mode === "video" ? "We'll send your video call link on WhatsApp before your session."
      : "We'll start the chat on WhatsApp at your time. Have a few photos of your skin in daylight ready.";
  };

  if (done) {
    const m = MODES.find((x) => x.id === done.mode)!, pl = PLACES.find((p) => p.id === done.place);
    return (
      <Sheet open={open} onOpenChange={(o) => setSheet(o ? "book" : null)} title={done.paid ? "You're booked!" : "Complete payment"}
        footer={done.paid
          ? <Button size="lg" className="w-full" onClick={() => openWA(`Hi ${STUDIO.name}! I just booked a consultation.\n\n${dayLong(done.day)} at ${hr(done.hour)}\n${m.name}${pl ? ` · ${pl.name}` : ""}\nName: ${f.name}\nPhone: ${f.phone}${f.note ? "\nSkin concerns: " + f.note : ""}\nCode: ${done.code}`)}>Send my booking on WhatsApp</Button>
          : <><p role="alert" className="mb-2 text-sm font-medium text-red-700">{err}</p><Button size="lg" variant="clay" className="w-full" disabled={busy} onClick={() => pay(done)}>{busy ? <Spinner /> : <Lock />} Pay {money(done.fee)}</Button></>}>
        <div className="text-center">
          <div className={cn("mx-auto grid size-16 place-items-center rounded-full", done.paid ? "bg-moss text-cream" : "bg-blush text-clay")}><Check className="size-8" /></div>
          <p className="mt-4 text-muted">{done.paid ? `Thank you, ${f.name.split(" ")[0]}. Your consultation is confirmed.` : "Your time is held for 30 minutes. Pay to confirm it."}</p>
        </div>
        <div className="mt-5 rounded-3xl bg-paper p-5 ring-1 ring-line" data-testid="bk-summary">
          <b className="font-serif text-2xl font-normal">{dayLong(done.day)} at {hr(done.hour)}</b>
          <p className="mt-1 text-sm text-muted">{m.name}{pl ? ` · ${pl.name}` : ""} · 1 hour · {money(done.fee)} {done.paid ? "paid" : ""}</p>
          <p className="mt-3 text-sm">{where(done)}</p>
        </div>
        {done.paid && <>
          <CodeCard code={done.code} value={done.code_value} label="Your product code" note="Off the products you buy · works once" />
          <p className="mt-3 text-center text-xs text-muted">Use it at checkout for {money(done.code_value)} off products. It's saved in this browser too; screenshot it to be safe.</p>
          <p className="mt-4 rounded-2xl bg-moss/[.07] p-3 text-center text-sm text-moss">After your consultation, your esthetician will send your personal routine to <b>My routine</b> (the checklist icon at the top).</p>
        </>}
      </Sheet>
    );
  }

  return (
    <Sheet open={open} onOpenChange={(o) => setSheet(o ? "book" : null)} title="Book a consultation"
      footer={<>
        {err && <p role="alert" className="mb-2 text-sm font-medium text-red-700" data-testid="bk-err">{err}</p>}
        <div className="mb-3 flex items-center justify-between gap-3 text-sm">
          <span className="text-muted">{day && hour != null ? <><b className="text-ink">{dayLong(day)}</b> at <b className="text-ink">{hr(hour)}</b></> : "Pick a time"}<br />{modeObj.name}{placeObj ? ` · ${placeObj.name}` : ""} · 1 hour</span>
          <b className="font-serif text-2xl font-normal">{money(settings.fee)}</b>
        </div>
        <Button size="lg" variant="clay" className="w-full" disabled={busy} onClick={book} data-testid="bk-go">{busy ? <Spinner /> : <Lock />} Pay {money(settings.fee)} &amp; book</Button>
        <p className="mt-2 text-center text-[0.7rem] text-muted">Includes a {money(settings.code_value)} product code · {settings.pay_live ? "Secure payment by Flutterwave" : "Demo mode: no money is charged"}</p>
      </>}>
      <H>How would you like to meet?</H>
      <div className="grid grid-cols-3 gap-2">
        {MODES.map(({ id, name, sub, Icon }) => (
          <button key={id} aria-pressed={mode === id} onClick={() => { setMode(id); setErr(""); }}
            className={cn("rounded-2xl border p-3 text-left transition", mode === id ? "border-ink bg-paper ring-1 ring-ink" : "border-line bg-paper/60 hover:border-ink/30")}>
            <Icon className={cn("size-5", mode === id ? "text-clay" : "text-muted")} />
            <b className="mt-2 block text-sm leading-tight">{name}</b><small className="text-[0.7rem] leading-tight text-muted">{sub}</small>
          </button>
        ))}
      </div>
      {mode === "studio" && (
        <>
          <H>Which studio?</H>
          <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Studio">
            {PLACES.map((p) => (
              <button key={p.id} role="radio" aria-checked={place === p.id} onClick={() => { setPlace(p.id); setErr(""); }} data-place={p.id}
                className={cn("flex items-start gap-2.5 rounded-2xl border p-3 text-left transition", place === p.id ? "border-ink bg-paper ring-1 ring-ink" : "border-line bg-paper/60 hover:border-ink/30")}>
                <MapPin className={cn("mt-0.5 size-4 shrink-0", place === p.id ? "text-clay" : "text-muted")} />
                <span><b className="block text-sm">{p.name}</b><small className="text-xs text-muted">{p.area}</small></span>
              </button>
            ))}
          </div>
        </>
      )}

      <H>Pick a day</H>
      {loadErr ? <p className="text-sm text-red-700">We couldn't load the free times. Check your connection and try again.</p>
        : !slots.loaded ? <div className="flex gap-2">{Array.from({ length: 6 }, (_, i) => <div key={i} className="h-[74px] w-16 shrink-0 animate-pulse rounded-2xl bg-sand/70" />)}</div>
        : (
          <div className="no-scrollbar -mx-5 flex gap-2 overflow-x-auto px-5 pb-1">
            {days.map((k) => {
              const d = fromYmd(k), full = !freeHours(settings, slots, k).length;
              return (
                <button key={k} aria-pressed={k === day} aria-label={`${dayLong(k)}${full ? ", fully booked" : ""}`} onClick={() => { setDay(k); setHour(null); }} data-day={k}
                  className={cn("grid w-16 shrink-0 justify-items-center rounded-2xl border py-2.5 transition", k === day ? "border-ink bg-ink text-cream" : "border-line bg-paper hover:border-ink/30", full && "opacity-45")}>
                  <small className="text-[0.65rem] font-semibold uppercase">{d.toLocaleDateString("en-GB", { weekday: "short", timeZone: "UTC" })}</small>
                  <b className="font-serif text-2xl font-normal leading-tight">{d.getUTCDate()}</b>
                  <small className="text-[0.65rem]">{d.toLocaleDateString("en-GB", { month: "short", timeZone: "UTC" })}</small>
                </button>
              );
            })}
          </div>
        )}

      <H>Pick a time <span className="font-normal normal-case tracking-normal">· 1 hour</span></H>
      <div id="bk-slots" className="grid grid-cols-4 gap-2">
        {day && hoursOf(settings).map((h) => {
          const taken = slots.taken.has(day + "|" + h), past = !hourOk(day, h);
          return taken || past ? (
            <button key={h} disabled className="rounded-xl border border-dashed border-line py-2 text-center text-xs text-muted/70"><s>{hr(h)}</s><small className="block text-[0.6rem]">{taken ? "Booked" : "Passed"}</small></button>
          ) : (
            <button key={h} aria-pressed={h === hour} onClick={() => { setHour(h); setErr(""); }} data-hour={h}
              className={cn("rounded-xl border py-3 text-sm font-semibold transition", h === hour ? "border-clay bg-clay text-white" : "border-line bg-paper hover:border-ink/30")}>{hr(h)}</button>
          );
        })}
      </div>
      {day && slots.loaded && !freeHours(settings, slots, day).length && <p className="mt-2 text-sm text-muted">This day is fully booked. Please pick another day.</p>}

      <H>Your details</H>
      <div className="grid gap-3">
        <Field label="Full name"><Input value={f.name} onChange={set("name")} autoComplete="name" aria-invalid={bad.includes("name")} data-testid="bk-name" /></Field>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Phone" hint="(WhatsApp)"><Input type="tel" value={f.phone} onChange={set("phone")} autoComplete="tel" placeholder="0801 234 5678" aria-invalid={bad.includes("phone")} data-testid="bk-phone" /></Field>
          <Field label="Email"><Input type="email" value={f.email} onChange={set("email")} autoComplete="email" aria-invalid={bad.includes("email")} /></Field>
        </div>
        <Field label="What would you like help with?"><Textarea rows={3} value={f.note} onChange={set("note")} placeholder="e.g. dark spots after acne, oily T-zone, my skin reacts to new products" /></Field>
      </div>
    </Sheet>
  );
}

const H = ({ children }: { children: React.ReactNode }) => <h4 className="mb-3 mt-7 font-sans text-xs font-bold uppercase tracking-[0.18em] text-muted first:mt-0">{children}</h4>;
