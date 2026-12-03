import { motion } from "motion/react";
import { useState } from "react";
import { ArrowUpRight, Check, Clock, MessageCircle, Plus, Store, Video } from "lucide-react";
import { useApp } from "@/lib/state";
import { cn, money, openWA } from "@/lib/utils";
import { CONCERNS, STUDIO, PLACES } from "@/lib/config";
import { BlurFade } from "@/components/ui/blur-fade";
import { MagicCard } from "@/components/ui/magic-card";
import { ShimmerButton } from "@/components/ui/shimmer-button";
import { Button } from "@/components/ui/button";
import { InstagramIcon, Logo, WhatsAppIcon } from "@/components/icons";
import { Studios, scrollTo } from "./Top";

const CONCERN_IMG: Record<string, string> = {
  Acne: "cosrx-bha", "Dark spots": "kojic-blemish-serum", Dryness: "cerave-hydrating-toner",
  "Oily skin": "medicube-zero-pore", Sensitive: "skin1004-centella", "Anti-ageing": "pdrn-serum",
};

export function SectionHead({ kicker, title, text, center, dark }: { kicker: string; title: React.ReactNode; text?: string; center?: boolean; dark?: boolean }) {
  return (
    <BlurFade className={cn("mb-10 flex flex-wrap items-end justify-between gap-6", center && "flex-col items-center text-center")}>
      <div className="max-w-[640px]">
        <span className={cn("kicker", dark && "text-clay-2")}>{kicker}</span>
        <h2 className="mt-3 text-[clamp(2.2rem,5vw,3.8rem)]">{title}</h2>
      </div>
      {text && <p className={cn("max-w-[380px] leading-relaxed", dark ? "text-cream/65" : "text-muted")}>{text}</p>}
    </BlurFade>
  );
}

export function Concerns() {
  const { products, setConcern } = useApp();
  const pick = (c: string) => { setConcern(c); scrollTo("shop"); };
  return (
    <section id="concerns" className="py-20 sm:py-28">
      <div className="wrap">
        <SectionHead kicker="Shop by concern" title={<>What's bothering <em className="text-clay">your</em> skin?</>} text="Pick a concern to see what helps. Not sure? That's exactly what a consultation is for." />
        <div className="grid auto-rows-[190px] grid-cols-2 gap-3 sm:gap-4 lg:auto-rows-[220px] lg:grid-cols-4">
          {CONCERNS.map((c, i) => {
            const n = products.filter((p) => p.concerns?.includes(c.name)).length;
            const big = i === 0 || i === 5;
            return (
              <BlurFade key={c.name} delay={i * 0.05} className={cn(big && "col-span-2 row-span-1 lg:row-span-2", i === 5 && "lg:col-span-4 lg:row-span-1")}>
                <MagicCard onClick={() => pick(c.name)} role="button" tabIndex={0} onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), pick(c.name))}
                  className="h-full cursor-pointer rounded-[28px] bg-paper p-5 ring-1 ring-line transition-shadow duration-300 hover:shadow-[0_30px_60px_-30px_rgba(31,43,37,.35)] sm:p-6"
                  glow={c.color + "33"}>
                  <div className="relative z-10 flex h-full flex-col">
                    <div className="flex items-start justify-between">
                      <span className="size-9 rounded-full shadow-inner" style={{ background: `radial-gradient(circle at 35% 30%, #fff9, transparent 55%), ${c.color}` }} />
                      <span className="grid size-9 place-items-center rounded-full bg-cream text-ink/60 transition group-hover:rotate-45 group-hover:bg-ink group-hover:text-cream"><ArrowUpRight className="size-4" /></span>
                    </div>
                    <div className="mt-auto">
                      <b className={cn("block font-serif font-normal leading-none", big ? "text-4xl sm:text-5xl" : "text-2xl sm:text-3xl")}>{c.name}</b>
                      <small className="mt-2 block text-muted">{c.desc}{n ? ` · ${n} products` : ""}</small>
                    </div>
                  </div>
                  {big && CONCERN_IMG[c.name] && (
                    <img src={`img/p/${CONCERN_IMG[c.name]}.jpg`} alt="" loading="lazy"
                      className={cn("pointer-events-none absolute object-cover opacity-90 transition duration-700 group-hover:scale-105", i === 0 ? "-right-6 bottom-0 top-10 hidden w-[52%] rounded-tl-[28px] sm:block lg:top-1/3 lg:w-[64%]" : "-right-4 bottom-0 top-6 hidden w-[42%] rounded-tl-[28px] sm:block lg:w-[30%]")} />
                  )}
                </MagicCard>
              </BlurFade>
            );
          })}
        </div>
      </div>
    </section>
  );
}

export function Consult() {
  const { settings, nextSlot, setSheet } = useApp();
  const modes = [[Store, "In the studio", PLACES.map((p) => p.name).join(" or ")], [Video, "Video call", "WhatsApp or Google Meet"], [MessageCircle, "WhatsApp chat", "Send photos of your skin"]] as const;
  return (
    <section id="consult" className="relative overflow-hidden bg-ink py-20 text-cream sm:py-28">
      <div aria-hidden className="absolute -right-40 -top-40 size-[640px] rounded-full bg-[radial-gradient(circle,rgba(184,101,61,.35),transparent_65%)]" />
      <div aria-hidden className="absolute -bottom-60 -left-40 size-[560px] rounded-full bg-[radial-gradient(circle,rgba(143,165,138,.18),transparent_65%)]" />
      <div className="wrap relative grid gap-12 lg:grid-cols-[1.15fr_.85fr] lg:gap-16">
        <div>
          <SectionHead dark kicker="Skin consultation" title={<>One hour with an expert. <em className="text-clay-2">A routine that works.</em></>} />
          <BlurFade><p className="-mt-4 max-w-[560px] text-lg leading-relaxed text-cream/70">Our esthetician looks at your skin, asks about your routine and lifestyle, and builds a plan with products that suit your skin type and budget.</p></BlurFade>
          <div className="mt-10 grid gap-5">
            {[
              ["Pick a time that suits you", `${STUDIO.hours}. Once a time is booked, it's gone for everyone else.`],
              ["Meet your esthetician", "Come to one of our studios, join a video call, or chat on WhatsApp with photos of your skin."],
              ["Get your routine and your code", `Your booking comes with a code for ${money(settings.code_value)} off the products you buy.`],
            ].map(([t, d], i) => (
              <BlurFade key={t} delay={i * 0.08} className="flex gap-4">
                <span className="grid size-10 shrink-0 place-items-center rounded-full border border-clay-2/40 font-serif text-lg text-clay-2">{i + 1}</span>
                <div><b className="block font-serif text-xl font-normal">{t}</b><small className="text-[0.92rem] text-cream/60">{d}</small></div>
              </BlurFade>
            ))}
          </div>
          <BlurFade className="mt-10">
            <span className="text-xs font-bold uppercase tracking-[0.2em] text-cream/50">Our studios</span>
            <div className="mt-3"><Studios dark /></div>
          </BlurFade>
          <BlurFade className="mt-6 flex items-center gap-4 rounded-3xl bg-white/5 p-4 ring-1 ring-white/10">
            <div className="grid size-14 shrink-0 place-items-center overflow-hidden rounded-full bg-clay font-serif text-2xl">
              {STUDIO.esthetician.photo ? <img src={`img/${STUDIO.esthetician.photo}`} alt="" className="size-full object-cover" /> : "M"}
            </div>
            <div><b className="block font-serif text-lg font-normal">{STUDIO.esthetician.name}</b><small className="text-cream/60">{STUDIO.esthetician.bio}</small></div>
          </BlurFade>
        </div>

        <BlurFade delay={0.1} className="lg:sticky lg:top-28 lg:self-start">
          <div className="relative rounded-[32px] bg-cream p-7 text-ink shadow-[0_40px_80px_-30px_rgba(0,0,0,.6)] sm:p-9">
            <div className="flex items-center justify-between"><span className="kicker">1-hour consultation</span><span className="inline-flex items-center gap-1 text-xs text-muted"><Clock className="size-3.5" /> 60 min</span></div>
            <div className="mt-3 font-serif text-6xl">{money(settings.fee)}</div>
            <ul className="mt-6 grid gap-3">
              {["Full skin assessment", "A personal morning and night routine", "Product picks for your skin and budget", "Follow-up questions on WhatsApp"].map((t) => (
                <li key={t} className="flex items-center gap-3 text-[0.95rem]"><span className="grid size-6 place-items-center rounded-full bg-moss/10 text-moss"><Check className="size-3.5" /></span>{t}</li>
              ))}
            </ul>
            <div className="mt-6 rounded-2xl border border-dashed border-clay/40 bg-blush/40 p-4 text-sm">Includes a <b>{money(settings.code_value)} product code</b> to use in the shop.</div>
            <div className="mt-6 grid gap-2">
              {modes.map(([I, t, s]) => (
                <div key={t} className="flex items-center gap-3 text-sm"><I className="size-4 text-clay" /><b className="font-semibold">{t}</b><span className="text-muted">· {s}</span></div>
              ))}
            </div>
            <ShimmerButton className="mt-7 w-full" onClick={() => setSheet("book")}>Book a consultation</ShimmerButton>
            {nextSlot && <p className="mt-3 text-center text-sm text-muted">Next free time: <b className="text-ink">{nextSlot}</b></p>}
          </div>
        </BlurFade>
      </div>
    </section>
  );
}

export function Faq() {
  const { settings } = useApp();
  const [open, setOpen] = useState<number | null>(0);
  const qs = [
    ["What is an esthetician?", "A licensed skin specialist trained to assess your skin, treat common concerns like acne, dark spots and dryness, and recommend the right products and routine. For medical conditions we'll point you to a dermatologist."],
    ["Where are your studios?", `We have two: ${PLACES.map((p) => `${p.name} (${p.area})`).join(" and ")}. You choose one when you book a studio consultation, and we send directions on WhatsApp.`],
    ["How do the codes work?", `New here? Join with your email and get ${money(settings.welcome_value)} off your first order. Every consultation booking also comes with a personal code for ${money(settings.code_value)} off products. Each code works once, and one code goes on each order.`],
    ["How do I pay?", "Securely with Flutterwave: card, bank transfer or USSD. Your booking or order is confirmed as soon as the payment goes through."],
    ["What if I need to change my time?", "Message us on WhatsApp at least 24 hours before and we'll move your booking to another free time."],
    ["How long does delivery take?", "Lagos 1–2 days (same-day express available), the rest of Nigeria 2–6 days depending on your state. You'll see the exact fee at checkout."],
  ];
  return (
    <section id="faq" className="py-20 sm:py-28">
      <div className="wrap max-w-[860px]">
        <SectionHead center kicker="Help" title={<>Questions, <em className="text-clay">answered</em></>} />
        <div className="grid gap-3">
          {qs.map(([q, a], i) => (
            <BlurFade key={q} delay={i * 0.04}>
              <div className={cn("rounded-3xl bg-paper ring-1 ring-line transition", open === i && "ring-clay/30 shadow-[0_20px_40px_-30px_rgba(31,43,37,.4)]")}>
                <button className="flex w-full items-center justify-between gap-4 px-6 py-5 text-left" aria-expanded={open === i} onClick={() => setOpen(open === i ? null : i)}>
                  <span className="font-serif text-xl">{q}</span>
                  <span className={cn("grid size-8 shrink-0 place-items-center rounded-full bg-cream transition duration-300", open === i && "rotate-45 bg-ink text-cream")}><Plus className="size-4" /></span>
                </button>
                <motion.div initial={false} animate={{ height: open === i ? "auto" : 0, opacity: open === i ? 1 : 0 }} className="overflow-hidden">
                  <p className="px-6 pb-6 leading-relaxed text-muted">{a}</p>
                </motion.div>
              </div>
            </BlurFade>
          ))}
        </div>
      </div>
    </section>
  );
}

export function JoinBand() {
  const { welcome, setWelcomeOpen, settings } = useApp();
  if (welcome) return null;
  return (
    <section className="wrap pb-20">
      <BlurFade>
        <div className="relative overflow-hidden rounded-[36px] bg-clay px-7 py-12 text-white sm:px-14 sm:py-16">
          <div aria-hidden className="absolute -right-20 -top-24 size-80 rounded-full bg-white/10" />
          <div aria-hidden className="absolute -bottom-28 right-40 size-64 rounded-full bg-white/10" />
          <div className="relative flex flex-wrap items-center justify-between gap-8">
            <div className="max-w-[560px]">
              <span className="text-[0.7rem] font-bold uppercase tracking-[0.24em] text-white/70">Join Mma</span>
              <h2 className="mt-3 text-[clamp(2rem,4.5vw,3.4rem)]">{money(settings.welcome_value)} off your first order, on us.</h2>
              <p className="mt-3 text-white/80">Sign up with your email, confirm the code we send, and your welcome gift is yours.</p>
            </div>
            <Button variant="light" size="lg" onClick={() => setWelcomeOpen(true)}>Join and get my code</Button>
          </div>
        </div>
      </BlurFade>
    </section>
  );
}

export function Footer() {
  const { pay_live } = useApp().settings;
  return (
    <footer className="bg-ink pb-10 pt-16 text-cream">
      <div className="wrap grid gap-10 md:grid-cols-[1.3fr_1fr_1fr]">
        <div>
          <Logo light />
          <p className="mt-4 max-w-[340px] text-sm leading-relaxed text-cream/60">Skin consultations and esthetician-picked skincare. {STUDIO.hours}.</p>
          <div className="mt-5 flex gap-2">
            <button onClick={() => openWA(`Hi ${STUDIO.name}! I have a question.`)} aria-label="WhatsApp" className="grid size-11 place-items-center rounded-full bg-white/10 transition hover:bg-[#25d366]"><WhatsAppIcon className="size-5" /></button>
            {STUDIO.instagram
              ? <a href={STUDIO.instagram} target="_blank" rel="noopener" aria-label="Instagram" className="grid size-11 place-items-center rounded-full bg-white/10 transition hover:bg-clay"><InstagramIcon className="size-5" /></a>
              : <span role="img" aria-label="Instagram (coming soon)" title="Instagram coming soon" className="grid size-11 place-items-center rounded-full bg-white/10"><InstagramIcon className="size-5" /></span>}
          </div>
        </div>
        <div>
          <b className="text-xs font-bold uppercase tracking-[0.2em] text-cream/50">Visit us</b>
          <ul className="mt-4 grid gap-3 text-sm">
            {PLACES.map((p) => <li key={p.id}><b className="block font-serif text-lg font-normal">{p.name}</b><span className="text-cream/60">{p.address}</span></li>)}
          </ul>
        </div>
        <div>
          <b className="text-xs font-bold uppercase tracking-[0.2em] text-cream/50">Talk to us</b>
          <ul className="mt-4 grid gap-2 text-sm text-cream/75">
            <li><button className="hover:text-white" onClick={() => openWA(`Hi ${STUDIO.name}! I have a question.`)}>WhatsApp · {STUDIO.whatsappDisplay}</button></li>
            <li><a href="#consult" className="hover:text-white">Book a consultation</a></li>
            <li><a href="#shop" className="hover:text-white">Shop</a></li>
            <li><a href="#faq" className="hover:text-white">Help</a></li>
          </ul>
        </div>
      </div>
      <div className="wrap mt-12 flex flex-wrap justify-between gap-3 border-t border-white/10 pt-6 text-xs text-cream/45">
        <span>© {new Date().getFullYear()} {STUDIO.name}.{pay_live ? " Payments by Flutterwave." : " Payments on this site are in demo mode: no money is charged."}</span>
        <span>Lagos, Nigeria</span>
      </div>
    </footer>
  );
}

export function WhatsAppFloat() {
  return (
    <button onClick={() => openWA(`Hi ${STUDIO.name}! I have a question.`)} aria-label="Chat on WhatsApp"
      className="fixed bottom-5 right-5 z-30 grid size-14 place-items-center rounded-full bg-[#25d366] text-white shadow-[0_14px_30px_-10px_rgba(37,211,102,.7)] transition hover:scale-105">
      <WhatsAppIcon className="size-7" />
    </button>
  );
}
