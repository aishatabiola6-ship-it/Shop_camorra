import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, Check, CreditCard, ListChecks, Lock, Tag } from "lucide-react";
import { FACE_CATS, addProduct, noteBought } from "@/lib/routine";
import { toast } from "sonner";
import { useApp } from "@/lib/state";
import { sb, payWithFlutterwave, type PayResult } from "@/lib/api";
import { DELIVERY, PLACES, STATE_ZONE } from "@/lib/config";
import { cn, errKey, money, store, thumbOf } from "@/lib/utils";
import { Sheet } from "./ui/sheet";
import { Button } from "./ui/button";
import { Field, Input, Select } from "./ui/input";
import { Spinner } from "./CodeCard";

type Order = { no: string; sub: number; disc: number; fee: number; total: number; items: { name: string; qty: number; price: number; option?: string | null }[]; tx_ref: string; paid: boolean };
type Ship = { id: string; name: string; fee: number; eta: string };

export const payMsg = (r: PayResult) => r.ok ? "" : {
  closed: "Payment wasn't completed. You can try again.",
  failed: "The payment didn't go through. Please try again or use another method.",
  not_set_up: "Online payment isn't switched on yet. Please message us on WhatsApp to pay.",
  offline: "We couldn't reach the payment page. Check your connection and try again.",
}[r.reason];

function shipOptions(state: string): Ship[] {
  const z = STATE_ZONE[state]; if (!z) return [];
  const zone = DELIVERY.zones[z], std = { id: "std", name: "Standard", fee: zone.fee, eta: zone.days };
  return z !== "lagos" ? [std] : [std, { id: "exp", name: "Express", fee: DELIVERY.express, eta: "Same day" }, ...PLACES.map((pl) => ({ id: "pick:" + pl.id, name: "Pick up · " + pl.name, fee: 0, eta: pl.area + " studio" }))];
}

export function CheckoutSheet() {
  const app = useApp();
  const { sheet, setSheet, bag, byId, subtotal, settings, myCodes, welcome, saveWelcome, bookings, saveBookings, clearBag, reloadProducts } = app;
  const open = sheet === "checkout";
  const [d, setD] = useState({ name: "", phone: "", email: "", state: "", city: "", address: "" });
  const [ship, setShip] = useState("std");
  const [code, setCode] = useState(""); const [applied, setApplied] = useState<{ code: string; value: number; kind: string } | null>(null);
  const [codeMsg, setCodeMsg] = useState<{ ok: boolean; t: string } | null>(null);
  const [bad, setBad] = useState<string[]>([]);
  const [err, setErr] = useState(""); const [busy, setBusy] = useState(false);
  const [order, setOrder] = useState<Order | null>(null); const [paid, setPaid] = useState(false);
  const [boughtIds, setBoughtIds] = useState<string[]>([]);
  const [shipName, setShipName] = useState("");

  useEffect(() => {
    if (!open) return;
    const a = store.get<Record<string, string>>("mmaAddr", {});
    setD((x) => ({ name: x.name || a.name || "", phone: x.phone || a.phone || "", email: x.email || a.email || "", state: x.state || a.state || "", city: x.city || a.city || "", address: x.address || a.address || "" }));
    setErr("");
    if (order && paid) { setOrder(null); setPaid(false); }
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  const opts = useMemo(() => shipOptions(d.state), [d.state]);
  const sh = opts.find((o) => o.id === ship) ?? opts[0];
  const disc = applied ? Math.min(applied.value, subtotal) : 0;
  const fee = sh ? sh.fee : 0, total = subtotal - disc + fee;
  const set = (k: keyof typeof d) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => { setD({ ...d, [k]: e.target.value }); setBad(bad.filter((b) => b !== k)); };

  async function apply(v = code) {
    v = v.trim().toUpperCase(); setCode(v); setApplied(null); setCodeMsg(null);
    if (!v) return;
    const { data, error } = await sb.rpc("mma_check_code", { p_code: v });
    if (error) { setCodeMsg({ ok: false, t: "We couldn't check the code. Check your connection and try again." }); return; }
    const r = data as { ok: boolean; value?: number; kind?: string; why?: string };
    if (r.ok) { setApplied({ code: v, value: r.value!, kind: r.kind ?? "" }); setCodeMsg({ ok: true, t: `${money(r.value!)} off${r.kind === "welcome" ? ". Welcome to Mma!" : ". Thanks for booking a consultation!"}` }); }
    else setCodeMsg({ ok: false, t: ({ invalid: "This code isn't valid.", used: "This code has already been used.", unpaid: "This code starts working once your consultation is paid." } as Record<string, string>)[r.why ?? ""] ?? "This code isn't valid." });
  }

  async function pay(o: Order) {
    setBusy(true); setErr("");
    const r = await payWithFlutterwave({ publicKey: settings.flw_public_key, txRef: o.tx_ref, amount: o.total, title: "Order", description: `Order ${o.no}`, customer: { name: d.name, email: d.email, phone: d.phone } });
    setBusy(false);
    if (r.ok) setPaid(true); else setErr(payMsg(r));
  }

  async function place() {
    const b: string[] = [];
    if (d.name.trim().length < 2) b.push("name");
    if (d.phone.replace(/\D/g, "").length < 10) b.push("phone");
    if (settings.pay_live && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(d.email.trim())) b.push("email");
    if (!d.state) b.push("state");
    const pick = sh?.id.startsWith("pick");
    if (!pick && d.address.trim().length < 5) b.push("address");
    setBad(b);
    if (b.length) { setErr("Please fill in the highlighted details."); return; }
    setBusy(true); setErr("");
    const { data, error } = await sb.rpc("mma_place_order", { p: { ...d, address: pick ? `Pick up at the ${sh.name.replace("Pick up · ", "")} studio` : d.address, zone: STATE_ZONE[d.state], ship: pick ? "pick" : sh.id, pay: "flutterwave", code: applied?.code ?? null, items: bag.map((l) => ({ id: l.id, qty: l.qty, option: l.option || null })) } });
    if (error) {
      setBusy(false);
      const gone = /(?:out_of_stock|gone):([\w-]+)/.exec(error.message || ""), gp = gone && byId(gone[1]);
      const k = errKey(error, ["code_used", "code_invalid", "code_unpaid", "bad_option"]);
      setErr(gp ? `Sorry, ${gp.name} just sold out or has fewer left. Please update your bag.`
        : k ? ({ code_used: "That code has just been used. Remove it to continue.", code_invalid: "That code isn't valid.", code_unpaid: "That code isn't active yet.", bad_option: "Please re-add any item that needs a scent or shade chosen." } as Record<string, string>)[k]
        : "We couldn't place your order. Check your connection and try again.");
      if (gp) reloadProducts();
      return;
    }
    const o = data as Order;
    if (applied) {
      if (welcome && welcome.code === applied.code) saveWelcome({ ...welcome, used: true });
      saveBookings(bookings.map((x) => (x.code === applied.code ? { ...x, used: true } : x)));
    }
    store.set("mmaAddr", d);
    const ids = [...new Set(bag.map((l) => l.id))]; noteBought(ids); setBoughtIds(ids);
    setOrder(o); setShipName(sh.name); clearBag(); setApplied(null); setCode(""); setCodeMsg(null); reloadProducts();
    if (o.paid) { setBusy(false); setPaid(true); return; }
    await pay(o);
  }

  const f = (k: string) => (bad.includes(k) ? { "aria-invalid": true } : {});
  const first = d.name.trim().split(" ")[0];

  if (order) {
    return (
      <Sheet open={open} onOpenChange={(o) => setSheet(o ? "checkout" : null)} title={paid ? "Order confirmed" : "Complete payment"}
        footer={paid ? <Button size="lg" className="w-full" onClick={() => { setSheet(null); setOrder(null); setPaid(false); document.getElementById("shop")?.scrollIntoView({ behavior: "smooth" }); }}>Continue shopping</Button>
          : <><p role="alert" className="mb-2 text-sm font-medium text-red-700">{err}</p><Button size="lg" className="w-full" disabled={busy} onClick={() => pay(order)}>{busy ? <Spinner /> : <Lock />} Pay {money(order.total)}</Button></>}>
        <div className="text-center">
          <div className={cn("mx-auto grid size-16 place-items-center rounded-full", paid ? "bg-moss text-cream" : "bg-blush text-clay")}>{paid ? <Check className="size-8" /> : <CreditCard className="size-7" />}</div>
          <h3 className="mt-4 text-3xl">{paid ? `Thank you, ${first}` : "Almost done"}</h3>
          <p className="mt-2 text-muted">{paid ? <>Order <b className="text-ink" data-testid="order-no">{order.no}</b> is confirmed. We'll message you on WhatsApp when it ships.</> : <>Order <b className="text-ink">{order.no}</b> is saved. Pay to confirm it; we'll hold your items for a little while.</>}</p>
        </div>
        <div className="mt-6 grid gap-2 rounded-3xl bg-paper p-4 ring-1 ring-line">
          {order.items.map((i, k) => <div key={k} className="flex justify-between gap-3 text-sm"><span>{i.name}{i.option ? ` · ${i.option}` : ""} <span className="text-muted">× {i.qty}</span></span><b>{money(i.price * i.qty)}</b></div>)}
          <Totals sub={order.sub} disc={order.disc} fee={order.fee} total={order.total} shipName={shipName} />
        </div>
        {paid && boughtIds.some((id) => FACE_CATS.includes(byId(id)?.cat ?? "")) && (
          <div className="mt-5 flex items-center gap-3 rounded-3xl bg-moss p-4 text-cream" data-testid="order-routine">
            <ListChecks className="size-6 shrink-0 text-clay-2" />
            <span className="flex-1 text-sm"><b className="block font-serif text-lg font-normal">Add these to your routine</b><span className="text-cream/70">Tick them off morning and night, and we'll remind you before they run out.</span></span>
            <Button variant="light" size="sm" onClick={() => { boughtIds.forEach((id) => { const p = byId(id); if (p && FACE_CATS.includes(p.cat)) addProduct(p); }); toast.success("Added to your routine"); setSheet("routine"); setOrder(null); setPaid(false); }}>Add</Button>
          </div>
        )}
        {paid && <p className="mt-4 text-center text-xs text-muted">{settings.pay_live ? "Paid securely with Flutterwave." : "Demo mode: no money was charged."}</p>}
      </Sheet>
    );
  }

  return (
    <Sheet open={open} onOpenChange={(o) => setSheet(o ? "checkout" : null)} title="Checkout"
      back={<button onClick={() => setSheet("bag")} aria-label="Back to bag" className="grid size-10 place-items-center rounded-full hover:bg-ink/5"><ArrowLeft className="size-5" /></button>}
      footer={<>
        {err && <p role="alert" className="mb-2 text-sm font-medium text-red-700" data-testid="co-err">{err}</p>}
        <Button size="lg" className="w-full" disabled={busy || !bag.length} onClick={place} data-testid="place">{busy ? <Spinner /> : <Lock />} Pay {money(total)}</Button>
        <p className="mt-2 flex items-center justify-center gap-1.5 text-[0.7rem] text-muted">{settings.pay_live ? "Secure payment by Flutterwave · card, transfer or USSD" : "Demo mode: no money is charged"}</p>
      </>}>
      <h4 className="mb-3 font-sans text-xs font-bold uppercase tracking-[0.18em] text-muted">Delivery details</h4>
      <div className="grid gap-3">
        <Field label="Full name"><Input value={d.name} onChange={set("name")} autoComplete="name" {...f("name")} /></Field>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Phone"><Input type="tel" value={d.phone} onChange={set("phone")} autoComplete="tel" placeholder="0801 234 5678" {...f("phone")} /></Field>
          <Field label="Email" hint="for your receipt"><Input type="email" value={d.email} onChange={set("email")} autoComplete="email" {...f("email")} /></Field>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="State"><Select value={d.state} onChange={set("state")} {...f("state")}><option value="">Choose your state</option>{Object.keys(STATE_ZONE).sort().map((s) => <option key={s}>{s}</option>)}</Select></Field>
          <Field label="City / area"><Input value={d.city} onChange={set("city")} placeholder="e.g. Lekki" /></Field>
        </div>
        {!sh?.id.startsWith("pick") && <Field label="Street address"><Input value={d.address} onChange={set("address")} autoComplete="street-address" placeholder="House number, street, landmark" {...f("address")} /></Field>}
      </div>

      <h4 className="mb-3 mt-7 font-sans text-xs font-bold uppercase tracking-[0.18em] text-muted">Delivery</h4>
      {opts.length ? (
        <div className="grid gap-2">
          {opts.map((o) => (
            <button key={o.id} aria-pressed={o.id === sh?.id} onClick={() => setShip(o.id)}
              className={cn("flex items-center gap-3 rounded-2xl border p-3.5 text-left transition", o.id === sh?.id ? "border-ink bg-paper ring-1 ring-ink" : "border-line bg-paper/60 hover:border-ink/30")}>
              <span className={cn("grid size-5 place-items-center rounded-full border-2", o.id === sh?.id ? "border-ink" : "border-line")}>{o.id === sh?.id && <span className="size-2.5 rounded-full bg-ink" />}</span>
              <span className="flex-1"><b className="block text-sm">{o.name}</b><small className="text-muted">{o.eta}</small></span>
              <b className="text-sm">{o.fee ? money(o.fee) : "Free"}</b>
            </button>
          ))}
        </div>
      ) : <p className="text-sm text-muted">Choose your state to see delivery options.</p>}

      <h4 className="mb-3 mt-7 font-sans text-xs font-bold uppercase tracking-[0.18em] text-muted">Discount code</h4>
      <div className="flex gap-2">
        <div className="relative flex-1">
          <Tag className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-muted" />
          <Input className="pl-10 font-mono uppercase" value={code} onChange={(e) => { setCode(e.target.value); setApplied(null); setCodeMsg(null); }} onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), apply())} placeholder="GLOW-… or MMA-…" autoComplete="off" spellCheck={false} data-testid="code" />
        </div>
        <Button variant="outline" className="h-12" onClick={() => apply()}>Apply</Button>
      </div>
      {codeMsg && <p className={cn("mt-2 text-sm font-medium", codeMsg.ok ? "text-moss" : "text-red-700")} data-testid="code-msg">{codeMsg.ok && "✓ "}{codeMsg.t}</p>}
      {!applied && myCodes.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-2 text-sm text-muted">Your codes:
          {myCodes.map((c) => <button key={c.code} onClick={() => apply(c.code)} className="rounded-full bg-blush/60 px-3 py-0.5 font-mono text-xs font-semibold text-clay hover:bg-blush">{c.code} · {money(c.value)}</button>)}
        </div>
      )}

      <h4 className="mb-3 mt-7 font-sans text-xs font-bold uppercase tracking-[0.18em] text-muted">Order summary</h4>
      <div className="grid gap-2 rounded-3xl bg-paper p-4 ring-1 ring-line">
        {bag.map((l) => { const p = byId(l.id); return p ? (
          <div key={l.id + (l.option ?? "")} className="flex items-center gap-3 text-sm"><img src={thumbOf(p)} alt="" className="size-11 rounded-xl object-cover" /><span className="flex-1">{p.name}{l.option ? ` · ${l.option}` : ""} <span className="text-muted">× {l.qty}</span></span><b>{money(p.price * l.qty)}</b></div>
        ) : null; })}
        <Totals sub={subtotal} disc={disc} fee={sh ? fee : null} total={total} shipName={sh?.name} />
      </div>
    </Sheet>
  );
}

function Totals({ sub, disc, fee, total, shipName }: { sub: number; disc: number; fee: number | null; total: number; shipName?: string }) {
  return (
    <div className="mt-2 grid gap-1.5 border-t border-line pt-3 text-sm">
      <div className="flex justify-between"><span className="text-muted">Subtotal</span><b>{money(sub)}</b></div>
      {disc > 0 && <div className="flex justify-between text-moss"><span>Discount code</span><b data-testid="disc">−{money(disc)}</b></div>}
      <div className="flex justify-between"><span className="text-muted">Delivery{shipName ? ` (${shipName})` : ""}</span><b>{fee == null ? "Choose state" : fee ? money(fee) : "Free"}</b></div>
      <div className="mt-1 flex items-baseline justify-between border-t border-line pt-2"><span className="font-semibold">Total</span><b className="font-serif text-2xl font-normal" data-testid="total">{money(total)}</b></div>
    </div>
  );
}
