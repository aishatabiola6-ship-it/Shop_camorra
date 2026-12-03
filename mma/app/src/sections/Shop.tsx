import { AnimatePresence, LayoutGroup, motion } from "motion/react";
import { useMemo, useState } from "react";
import { Plus, Search, X } from "lucide-react";
import { useApp } from "@/lib/state";
import { CATS, CONCERNS, STUDIO } from "@/lib/config";
import { cn, hasPhoto, imgOf, money, openWA, type Product } from "@/lib/utils";
import { SectionHead } from "./Middle";

export function Shop() {
  const { products, loaded, concern, setConcern, settings } = useApp();
  const [tab, setTab] = useState("All");
  const [q, setQ] = useState("");
  const [limit, setLimit] = useState(16);
  const cats = useMemo(() => ["All", ...CATS.filter((c) => products.some((p) => p.cat === c))], [products]);
  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    return products.filter((p) => (tab === "All" || p.cat === tab) && (!concern || p.concerns?.includes(concern))
      && (!s || `${p.name} ${p.brand ?? ""} ${p.cat}`.toLowerCase().includes(s)));
  }, [products, tab, concern, q]);

  return (
    <section id="shop" className="bg-paper/50 py-20 sm:py-28">
      <div className="wrap">
        <SectionHead kicker="The shop" title={<>Skincare, chosen by an <em className="text-clay">esthetician</em></>}
          text={`Joined Mma or booked a consultation? Your ${money(settings.welcome_value)} or ${money(settings.code_value)} code goes on at checkout.`} />

        <div className="sticky top-[84px] z-20 -mx-4 mb-8 bg-gradient-to-b from-[#faf6ef] via-[#faf6ef]/95 to-transparent px-4 pb-4 pt-2">
          <div className="flex flex-wrap items-center gap-3">
            <LayoutGroup id="tabs">
              <div role="tablist" aria-label="Category" className="no-scrollbar flex flex-1 gap-1 overflow-x-auto rounded-full bg-sand/70 p-1">
                {cats.map((c) => (
                  <button key={c} role="tab" aria-selected={c === tab} onClick={() => { setTab(c); setLimit(16); }}
                    className={cn("relative shrink-0 rounded-full px-4 py-2 text-sm font-semibold transition-colors", c === tab ? "text-cream" : "text-ink/65 hover:text-ink")}>
                    {c === tab && <motion.span layoutId="tab-pill" className="absolute inset-0 rounded-full bg-ink" transition={{ type: "spring", stiffness: 400, damping: 34 }} />}
                    <span className="relative">{c}</span>
                  </button>
                ))}
              </div>
            </LayoutGroup>
            <label className="relative w-full sm:w-64">
              <Search className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-muted" />
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search products or brands" aria-label="Search"
                className="h-11 w-full rounded-full border border-line bg-paper pl-10 pr-4 text-sm outline-none transition focus:border-clay focus:ring-4 focus:ring-clay/10" />
            </label>
          </div>
          <div role="group" aria-label="Filter by concern" className="no-scrollbar mt-3 flex gap-2 overflow-x-auto">
            <Chip on={!concern} onClick={() => setConcern(null)}>All concerns</Chip>
            {CONCERNS.map((c) => (
              <Chip key={c.name} on={concern === c.name} onClick={() => setConcern(concern === c.name ? null : c.name)}>
                <span className="size-2.5 rounded-full" style={{ background: c.color }} />{c.name}{concern === c.name && <X className="size-3" />}
              </Chip>
            ))}
          </div>
        </div>

        {!loaded ? (
          <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">{Array.from({ length: 8 }, (_, i) => <div key={i} className="aspect-[4/6] animate-pulse rounded-[26px] bg-sand/60" />)}</div>
        ) : !products.length ? (
          <p className="py-16 text-center text-muted">We couldn't load the products. Check your connection and refresh.</p>
        ) : !list.length ? (
          <p className="py-16 text-center text-muted">Nothing here yet. Try another filter, or <button className="font-semibold text-clay underline" onClick={() => openWA(`Hi ${STUDIO.name}! I'm looking for a product.`)}>ask us on WhatsApp</button>.</p>
        ) : (
          <>
            <motion.div layout className="grid grid-cols-2 gap-x-3 gap-y-6 sm:gap-x-5 md:grid-cols-3 lg:grid-cols-4" data-testid="grid">
              <AnimatePresence mode="popLayout">
                {list.slice(0, limit).map((p, i) => <Card key={p.id} p={p} i={i} />)}
              </AnimatePresence>
            </motion.div>
            {list.length > limit && (
              <div className="mt-12 text-center">
                <button onClick={() => setLimit((l) => l + 16)} className="rounded-full border border-ink/15 px-7 py-3 text-sm font-semibold transition hover:bg-ink hover:text-cream">
                  Show more · {list.length - limit} left
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </section>
  );
}

function Chip({ on, children, onClick }: { on: boolean; children: React.ReactNode; onClick: () => void }) {
  return (
    <button aria-pressed={on} onClick={onClick}
      className={cn("inline-flex shrink-0 items-center gap-2 rounded-full border px-3.5 py-1.5 text-[0.8rem] font-semibold transition", on ? "border-ink bg-ink text-cream" : "border-line bg-paper text-ink/70 hover:border-ink/30")}>
      {children}
    </button>
  );
}

function Card({ p, i }: { p: Product; i: number }) {
  const { openProduct, add } = useApp();
  const out = p.stock <= 0;
  const second = (p.imgs?.length ?? 0) > 1;
  return (
    <motion.article layout initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0, transition: { delay: Math.min(i, 8) * 0.03 } }} exit={{ opacity: 0, scale: 0.96 }}
      className="group cursor-pointer" tabIndex={0} onClick={() => openProduct(p.id)} onKeyDown={(e) => { if ((e.key === "Enter" || e.key === " ") && e.target === e.currentTarget) { e.preventDefault(); openProduct(p.id); } }}
      data-testid="card" data-id={p.id}>
      <div className="relative aspect-[4/5] overflow-hidden rounded-[26px] bg-[#f3ece2] ring-1 ring-line/60">
        <img src={imgOf(p)} alt="" loading="lazy" className={cn("absolute inset-0 size-full object-cover transition duration-700 group-hover:scale-[1.04]", second && "group-hover:opacity-0", !hasPhoto(p) && "object-contain p-6")} />
        {second && <img src={imgOf(p, 1)} alt="" loading="lazy" className="absolute inset-0 size-full object-cover opacity-0 transition duration-700 group-hover:opacity-100" />}
        {(out || p.badge) && <span className={cn("absolute left-3 top-3 rounded-full px-2.5 py-1 text-[0.65rem] font-bold uppercase tracking-wider", out ? "bg-ink/80 text-cream" : "bg-paper/90 text-clay backdrop-blur")}>{out ? "Sold out" : p.badge}</span>}
        <button disabled={out} aria-label={`Add ${p.name} to bag`} data-add={p.id}
          onClick={(e) => { e.stopPropagation(); if (p.options?.length) openProduct(p.id); else add(p.id); }}
          className="absolute bottom-3 right-3 grid size-11 place-items-center rounded-full bg-ink text-cream shadow-lg transition duration-300 hover:scale-110 hover:bg-clay disabled:opacity-0 sm:translate-y-2 sm:opacity-0 sm:group-hover:translate-y-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100">
          <Plus className="size-5" />
        </button>
      </div>
      <div className="px-1 pt-3">
        <small className="text-[0.7rem] font-semibold uppercase tracking-[0.14em] text-muted">{p.brand || p.cat}</small>
        <h3 className="mt-1 line-clamp-2 font-sans text-[0.95rem] font-semibold leading-snug tracking-normal">{p.name}</h3>
        <div className="mt-1.5 flex items-center gap-2">
          <span className="font-serif text-lg">{money(p.price)}</span>
          {p.options?.length ? <small className="text-xs text-muted">· {p.options.length} options</small> : p.size ? <small className="text-xs text-muted">· {p.size}</small> : null}
        </div>
      </div>
    </motion.article>
  );
}
