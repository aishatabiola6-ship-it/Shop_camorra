import { m, useScroll, useTransform } from "motion/react";
import { useEffect, useMemo, useState } from "react";
import { ArrowRight, Calendar, ListChecks, MapPin, ShoppingBag, Sparkles, Star } from "lucide-react";
import { useApp } from "@/lib/state";
import { cn, money, thumb } from "@/lib/utils";
import { PLACES } from "@/lib/config";
import { Button } from "@/components/ui/button";
import { ShimmerButton } from "@/components/ui/shimmer-button";
import { Aurora } from "@/components/ui/aurora";
import { WordReveal } from "@/components/ui/word-reveal";
import { Marquee } from "@/components/ui/marquee";
import { Logo } from "@/components/icons";

export const scrollTo = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });

export function TopBar() {
  const { settings, welcome, setWelcomeOpen, setSheet } = useApp();
  return (
    <div className="relative z-50 bg-ink px-4 py-2 text-center text-[0.8rem] text-cream/85">
      {welcome ? (
        <>Book a skin consultation and get <b className="text-clay-2">{money(settings.code_value)} off</b> your products. <button className="ml-1 font-bold text-cream underline underline-offset-4" onClick={() => setSheet("book")}>Book now</button></>
      ) : (
        <>New here? Join and get <b className="text-clay-2">{money(settings.welcome_value)} off</b> your first order. <button className="ml-1 font-bold text-cream underline underline-offset-4" onClick={() => setWelcomeOpen(true)}>Join now</button></>
      )}
    </div>
  );
}

export function Nav() {
  const { bagCount, setSheet, welcome, setWelcomeOpen } = useApp();
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const f = () => setScrolled(scrollY > 40);
    f(); addEventListener("scroll", f, { passive: true });
    return () => removeEventListener("scroll", f);
  }, []);
  const links = [["consult", "Consultation"], ["shop", "Shop"], ["gallery", "Gallery"], ["concerns", "Skin concerns"], ["faq", "Help"]];
  return (
    <header className="sticky top-0 z-40 px-3 pt-3">
      <div className={cn("wrap flex h-16 items-center gap-2 rounded-full px-3 transition-all duration-500 sm:gap-4 sm:px-6",
        scrolled ? "bg-paper/80 shadow-[0_10px_40px_-20px_rgba(31,43,37,.35)] ring-1 ring-line/70 backdrop-blur-xl" : "bg-transparent")}>
        <a href="#top" className="shrink-0" aria-label="Mma Skin Studio, home"><Logo /></a>
        <nav aria-label="Main" className="mx-auto hidden items-center gap-1 lg:flex">
          {links.map(([id, t]) => (
            <a key={id} href={`#${id}`} onClick={id === "gallery" ? undefined : (e) => { e.preventDefault(); scrollTo(id); }}
              className="rounded-full px-3.5 py-2 text-sm font-medium text-ink/75 transition hover:bg-ink/5 hover:text-ink">{t}</a>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-1 sm:gap-2 lg:ml-0">
          {!welcome && <Button variant="ghost" size="sm" className="hidden sm:inline-flex" onClick={() => setWelcomeOpen(true)}><Sparkles /> Join</Button>}
          <Button size="sm" variant="clay" onClick={() => setSheet("book")}><Calendar /> <span>Book<span className="hidden sm:inline"> a consultation</span></span></Button>
          <button onClick={() => setSheet("routine")} aria-label="My skincare routine" title="My routine" className="grid size-10 place-items-center rounded-full transition hover:bg-ink/5" data-testid="open-routine">
            <ListChecks className="size-5" />
          </button>
          <button onClick={() => setSheet("bag")} aria-label={`Open bag, ${bagCount} items`} className="relative grid size-10 place-items-center rounded-full transition hover:bg-ink/5">
            <ShoppingBag className="size-5" />
            {bagCount > 0 && <m.span key={bagCount} initial={{ scale: 0.4 }} animate={{ scale: 1 }} className="absolute -right-0.5 -top-0.5 grid min-w-5 place-items-center rounded-full bg-clay px-1 text-[0.65rem] font-bold leading-5 text-white">{bagCount}</m.span>}
          </button>
        </div>
      </div>
    </header>
  );
}

export function Hero() {
  const { settings, nextSlot, setSheet } = useApp();
  const { scrollY } = useScroll();
  const y = useTransform(scrollY, [0, 600], [0, 80]);
  return (
    <section id="top" className="relative -mt-[76px] overflow-hidden pb-16 pt-[120px] sm:pb-24 lg:pt-[150px]">
      <Aurora />
      <div className="wrap relative grid items-center gap-12 lg:grid-cols-[1.1fr_.9fr]">
        <div>
          <m.span initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="inline-flex items-center gap-2 rounded-full border border-ink/10 bg-paper/70 py-1.5 pl-1.5 pr-4 text-xs font-semibold backdrop-blur">
            <span className="rounded-full bg-moss px-2.5 py-1 text-[0.65rem] font-bold uppercase tracking-wider text-cream">Lagos</span>
            Skin studio · {PLACES.map((p) => p.name).join(" & ")}
          </m.span>
          <h1 className="mt-6 text-[clamp(3rem,8.4vw,6.4rem)] leading-[0.98]">
            <WordReveal text="Skincare that starts with *your* skin." em={(w) => <em className="text-clay">{w}</em>} />
          </h1>
          <m.p initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.55 }} className="mt-6 max-w-[540px] text-lg leading-relaxed text-muted">
            Talk to a licensed esthetician about acne, dark spots, dryness or anything else. Leave with a routine made for you, and get your products delivered anywhere in Nigeria.
          </m.p>
          <m.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.7 }} className="mt-9 flex flex-wrap gap-3">
            <ShimmerButton onClick={() => setSheet("book")}>Book a consultation · {money(settings.fee)}</ShimmerButton>
            <Button variant="outline" size="lg" onClick={() => scrollTo("shop")}>Shop skincare <ArrowRight /></Button>
          </m.div>
          <m.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.9 }} className="mt-10 flex flex-wrap items-center gap-x-8 gap-y-4">
            <div className="flex items-center gap-3">
              <div className="flex -space-x-2">
                {["anua-heartleaf-toner", "cosrx-snail", "skin1004-centella"].map((s) => <img key={s} src={thumb(s)} alt="" className="size-9 rounded-full border-2 border-cream object-cover" />)}
              </div>
              <div className="text-sm leading-tight"><div className="flex text-clay">{[0, 1, 2, 3, 4].map((i) => <Star key={i} className="size-3.5 fill-current" />)}</div><span className="text-muted">Esthetician-picked brands</span></div>
            </div>
            <div className="text-sm leading-tight"><b className="block font-serif text-2xl font-normal">{money(settings.code_value)}</b><span className="text-muted">back on products with every consultation</span></div>
          </m.div>
        </div>

        <m.div style={{ y }} className="relative mx-auto w-full max-w-[460px]">
          <m.div initial={{ opacity: 0, scale: 0.94, y: 30 }} animate={{ opacity: 1, scale: 1, y: 0 }} transition={{ duration: 1, ease: [0.2, 0.8, 0.2, 1] }}
            className="relative aspect-[4/5] overflow-hidden rounded-t-[999px] rounded-b-[40px] shadow-[0_50px_100px_-40px_rgba(31,43,37,.6)]">
            <img src="img/p/lifestyle-foam.jpg" alt="Washing her face with a gentle foam cleanser" className="size-full object-cover" />
            <div className="absolute inset-0 bg-gradient-to-t from-ink/30 to-transparent" />
          </m.div>
          <div aria-hidden className="absolute -right-6 -top-6 size-28 animate-spin-slow rounded-full border border-dashed border-clay/40" />
          <m.div initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.9 }}
            className="absolute -left-4 bottom-16 animate-float rounded-3xl bg-paper/90 p-4 shadow-xl ring-1 ring-line backdrop-blur sm:-left-10">
            <div className="flex items-center gap-2 text-xs text-muted"><span className="relative flex size-2"><span className="absolute inline-flex size-full animate-ping rounded-full bg-green-500/60" /><span className="relative inline-flex size-2 rounded-full bg-green-600" /></span>Next free consultation</div>
            <b className="mt-1 block font-serif text-xl font-normal" data-testid="next-slot">{nextSlot ?? "Checking times…"}</b>
          </m.div>
          <m.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 1.05 }}
            className="absolute -right-3 top-24 rounded-3xl bg-ink p-4 text-cream shadow-xl [animation-delay:1.5s] animate-float sm:-right-8">
            <b className="block font-serif text-lg font-normal">Fade dark spots</b>
            <small className="text-cream/65">Kojic acid · Niacinamide · SPF 50</small>
          </m.div>
        </m.div>
      </div>
    </section>
  );
}

export function Brands() {
  const { products } = useApp();
  const brands = useMemo(() => {
    const seen = new Map<string, number>();
    products.forEach((p) => p.brand && seen.set(p.brand, (seen.get(p.brand) ?? 0) + 1));
    return [...seen.entries()].sort((a, b) => b[1] - a[1]).map(([b]) => b).slice(0, 18);
  }, [products]);
  if (!brands.length) return null;
  return (
    <section aria-label="Brands we stock" className="border-y border-line bg-paper/60 py-6">
      <Marquee duration={50} className="[--gap:2.5rem]">
        {brands.map((b) => (
          <span key={b} className="flex items-center gap-10 whitespace-nowrap font-serif text-2xl italic text-ink/70 sm:text-3xl">{b}<span className="text-base not-italic text-clay">✦</span></span>
        ))}
      </Marquee>
    </section>
  );
}

export function Studios({ dark }: { dark?: boolean }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {PLACES.map((p) => (
        <a key={p.id} href={p.map} target="_blank" rel="noopener" className={cn("group flex items-start gap-3 rounded-3xl p-4 transition", dark ? "bg-white/5 ring-1 ring-white/10 hover:bg-white/10" : "bg-paper ring-1 ring-line hover:ring-clay/40")}>
          <span className={cn("grid size-10 shrink-0 place-items-center rounded-full", dark ? "bg-clay/20 text-clay-2" : "bg-blush text-clay")}><MapPin className="size-4" /></span>
          <span>
            <b className="block font-serif text-lg font-normal">{p.name}</b>
            <small className={dark ? "text-cream/60" : "text-muted"}>{p.area} · <span className="underline-offset-2 group-hover:underline">Map</span></small>
          </span>
        </a>
      ))}
    </div>
  );
}
