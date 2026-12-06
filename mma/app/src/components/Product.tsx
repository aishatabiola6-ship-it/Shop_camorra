import { m } from "motion/react";
import { useEffect, useState } from "react";
import { Check, ListChecks, Minus, Plus, ShoppingBag, Sparkles, Trash2, Truck } from "lucide-react";
import { FACE_CATS, addProduct, useRoutine } from "@/lib/routine";
import { toast } from "sonner";
import { useApp } from "@/lib/state";
import { cn, hasPhoto, imgOf, money, thumbOf } from "@/lib/utils";
import { Modal, Sheet } from "./ui/sheet";
import { Button } from "./ui/button";

export function ProductModal() {
  const { product, openProduct, byId, add, setSheet } = useApp();
  const p = product ? byId(product) : undefined;
  const [img, setImg] = useState(0);
  const [opt, setOpt] = useState<string | null>(null);
  const [shake, setShake] = useState(0);
  const r = useRoutine();
  useEffect(() => { setImg(0); setOpt(null); }, [product]);

  return (
    <Modal open={!!p} onOpenChange={(o) => !o && openProduct(null)} title={p?.name ?? "Product"}>
      {p && (
        <div className="grid md:grid-cols-[1.05fr_1fr]">
          <div className="relative bg-[#f3ece2] md:rounded-l-[28px]">
            <m.img key={img} initial={{ opacity: 0 }} animate={{ opacity: 1 }} src={imgOf(p, img)} alt={p.name}
              className={cn("aspect-[4/5] w-full object-cover md:rounded-l-[28px]", !hasPhoto(p) && "object-contain p-10")} />
            {(p.imgs?.length ?? 0) > 1 && (
              <div className="absolute inset-x-0 bottom-4 flex justify-center gap-2">
                {p.imgs!.map((_, i) => (
                  <button key={i} aria-label={`Photo ${i + 1}`} aria-pressed={i === img} onClick={() => setImg(i)}
                    className={cn("size-14 overflow-hidden rounded-xl ring-2 transition", i === img ? "ring-ink" : "ring-white/70 opacity-75 hover:opacity-100")}>
                    <img src={thumbOf(p, i)} alt="" className="size-full object-cover" />
                  </button>
                ))}
              </div>
            )}
          </div>
          <div className="flex flex-col p-6 sm:p-9">
            <span className="kicker">{[p.brand, p.cat].filter(Boolean).join(" · ")}</span>
            <h3 className="mt-3 text-[clamp(1.8rem,3.5vw,2.6rem)]">{p.name}</h3>
            <div className="mt-3 flex items-baseline gap-2"><span className="font-serif text-3xl">{money(p.price)}</span>{p.size && <small className="text-muted">{p.size}</small>}</div>
            {!!p.concerns?.length && <div className="mt-4 flex flex-wrap gap-1.5">{p.concerns.map((c) => <span key={c} className="rounded-full bg-sand px-3 py-1 text-xs font-semibold text-ink/75">{c}</span>)}</div>}
            {p.description && <p className="mt-5 leading-relaxed text-muted">{p.description}</p>}
            {p.how_to && <div className="mt-5 rounded-2xl bg-cream p-4 text-sm leading-relaxed"><b className="mb-1 flex items-center gap-1.5 font-semibold"><Sparkles className="size-3.5 text-clay" /> How to use</b>{p.how_to}</div>}
            {!!p.options?.length && (
              <m.div key={shake} animate={shake ? { x: [0, -6, 6, -3, 0] } : undefined} transition={{ duration: 0.3 }} className="mt-6">
                <b className="text-sm font-semibold">Choose one</b>
                <div role="radiogroup" className="mt-2 flex flex-wrap gap-2">
                  {p.options.map((o) => (
                    <button key={o} role="radio" aria-checked={opt === o} onClick={() => setOpt(o)}
                      className={cn("rounded-full border px-4 py-2 text-sm font-semibold transition", opt === o ? "border-ink bg-ink text-cream" : "border-line bg-paper hover:border-ink/40")}>{o}</button>
                  ))}
                </div>
              </m.div>
            )}
            {p.stock > 0 && p.stock <= 3 && <p className="mt-4 text-sm font-semibold text-clay">Only {p.stock} left</p>}
            <div className="mt-auto flex gap-3 pt-7">
              <Button size="lg" className="flex-1" disabled={p.stock <= 0}
                onClick={() => {
                  if (p.options?.length && !opt) { toast("Choose an option first"); setShake((s) => s + 1); return; }
                  add(p.id, opt); openProduct(null); setSheet("bag");
                }}>
                <ShoppingBag /> {p.stock <= 0 ? "Sold out" : `Add to bag · ${money(p.price)}`}
              </Button>
            </div>
            {FACE_CATS.includes(p.cat) && (r.steps.some((s) => s.pid === p.id)
              ? <button className="mt-3 flex items-center justify-center gap-1.5 text-sm font-semibold text-moss" onClick={() => { openProduct(null); setSheet("routine"); }}><Check className="size-4" /> In your routine</button>
              : <button className="mt-3 flex items-center justify-center gap-1.5 text-sm font-semibold text-ink/70 underline-offset-4 hover:underline" data-testid="add-routine"
                  onClick={() => { addProduct(p); toast.success("Added to your routine", { action: { label: "See routine", onClick: () => { openProduct(null); setSheet("routine"); } } }); }}><ListChecks className="size-4" /> Add to my routine</button>)}
            <p className="mt-4 flex items-center gap-2 text-xs text-muted"><Truck className="size-3.5" /> Delivery anywhere in Nigeria · Lagos in 1–2 days</p>
          </div>
        </div>
      )}
    </Modal>
  );
}

export function BagSheet() {
  const { sheet, setSheet, bag, byId, setQty, remove, subtotal, myCodes, settings, welcome, setWelcomeOpen } = useApp();
  const mine = myCodes[0];
  return (
    <Sheet open={sheet === "bag"} onOpenChange={(o) => setSheet(o ? "bag" : null)} title="Your bag"
      footer={bag.length ? (
        <>
          <div className="mb-3 flex items-baseline justify-between"><span className="text-muted">Subtotal</span><b className="font-serif text-2xl font-normal" data-testid="bag-sub">{money(subtotal)}</b></div>
          <Button size="lg" className="w-full" onClick={() => setSheet("checkout")}>Checkout</Button>
        </>
      ) : undefined}>
      {!bag.length ? (
        <div className="grid place-items-center gap-4 py-16 text-center">
          <span className="grid size-16 place-items-center rounded-full bg-sand"><ShoppingBag className="size-6 text-muted" /></span>
          <p className="text-muted">Your bag is empty.</p>
          <Button variant="outline" onClick={() => { setSheet(null); document.getElementById("shop")?.scrollIntoView({ behavior: "smooth" }); }}>Shop skincare</Button>
        </div>
      ) : (
        <div className="grid gap-4">
          {bag.map((l, i) => {
            const p = byId(l.id); if (!p) return null;
            return (
              <m.div layout key={l.id + (l.option ?? "")} className="flex gap-3 rounded-3xl bg-paper p-3 ring-1 ring-line">
                <img src={thumbOf(p)} alt="" className="size-20 shrink-0 rounded-2xl object-cover" />
                <div className="min-w-0 flex-1">
                  <b className="line-clamp-2 text-sm font-semibold leading-snug">{p.name}</b>
                  {l.option && <small className="text-xs font-semibold text-clay">{l.option}</small>}
                  <div className="mt-2 flex items-center justify-between">
                    <div className="flex items-center rounded-full ring-1 ring-line">
                      <button onClick={() => setQty(i, -1)} aria-label="Less" className="grid size-8 place-items-center"><Minus className="size-3.5" /></button>
                      <span className="w-6 text-center text-sm font-semibold">{l.qty}</span>
                      <button onClick={() => setQty(i, 1)} aria-label="More" className="grid size-8 place-items-center"><Plus className="size-3.5" /></button>
                    </div>
                    <b className="font-serif text-lg font-normal">{money(p.price * l.qty)}</b>
                  </div>
                </div>
                <button onClick={() => remove(i)} aria-label={`Remove ${p.name}`} className="self-start p-1 text-muted transition hover:text-red-700"><Trash2 className="size-4" /></button>
              </m.div>
            );
          })}
          <div className="rounded-3xl border border-dashed border-clay/40 bg-blush/30 p-4 text-sm">
            {mine ? <>Your code <b className="font-mono">{mine.code}</b> takes {money(mine.value)} off at checkout.</>
              : !welcome ? <>New here? <button className="font-bold text-clay underline" onClick={() => { setSheet(null); setWelcomeOpen(true); }}>Join</button> and get {money(settings.welcome_value)} off this order.</>
              : <>Book a consultation and get <b>{money(settings.code_value)} off</b> your products. <button className="font-bold text-clay underline" onClick={() => setSheet("book")}>Book now</button></>}
          </div>
        </div>
      )}
    </Sheet>
  );
}
