import { m } from "motion/react";
import { ArrowRight, BellRing, Camera, Check, Flame, ListChecks, Moon, Sun } from "lucide-react";
import { useApp } from "@/lib/state";
import { cn } from "@/lib/utils";
import { isDone, kindOf, nowWhen, stepsFor, streak, useRoutine } from "@/lib/routine";
import { Button } from "@/components/ui/button";

const DEMO = [["Cleanse", "Heartleaf pore cleansing foam", true], ["Treat", "Niacinamide 10% + TXA serum", true], ["Moisturise", "Centella soothing cream", false], ["Protect", "Sun serum SPF 50", false]] as const;

/** Homepage band for the routine tracker. Shows the visitor's own routine once they have one. */
export function RoutineBand() {
  const { setSheet } = useApp();
  const r = useRoutine();
  const w = nowWhen(), mine = stepsFor(r, w), has = r.steps.length > 0;
  const rows = has ? mine.slice(0, 5).map((s) => [kindOf(s.kind).label, s.name, isDone(r, s.id, w)] as const) : DEMO;
  const doneN = rows.filter((x) => x[2]).length, st = has ? streak(r) : 6;
  return (
    <section id="routine" aria-label="Skincare routine tracker" className="relative overflow-hidden bg-moss py-20 text-cream sm:py-28">
      <div aria-hidden className="pointer-events-none absolute -right-40 -top-40 size-[520px] rounded-full bg-clay/25 blur-3xl" />
      <div className="wrap relative grid items-center gap-12 lg:grid-cols-[1fr_.9fr]">
        <div>
          <span className="text-[0.7rem] font-bold uppercase tracking-[0.24em] text-clay-2">New · Free routine tracker</span>
          <h2 className="mt-4 text-[clamp(2.4rem,6vw,4.2rem)]">Your routine, <em className="text-clay-2">ticked off</em> morning and night.</h2>
          <p className="mt-5 max-w-[520px] text-lg leading-relaxed text-cream/70">Good skin comes from doing the simple things every day. Build your routine from the products you use, check it off, and watch your skin change.</p>
          <ul className="mt-7 grid gap-3 text-[0.95rem] text-cream/85">
            {[[ListChecks, "Morning and night checklists, with a streak to keep you going"], [Camera, "Weekly skin check-ins and private progress photos"], [BellRing, "Reminders on your phone, and a nudge when a product is running low"]].map(([I, t], i) => {
              const Icon = I as typeof Sun;
              return <li key={i} className="flex gap-3"><span className="grid size-8 shrink-0 place-items-center rounded-full bg-cream/10"><Icon className="size-4 text-clay-2" /></span><span className="pt-1">{t as string}</span></li>;
            })}
          </ul>
          <div className="mt-9 flex flex-wrap gap-3">
            <Button variant="clay" size="lg" onClick={() => setSheet("routine")} data-testid="band-routine">{has ? "Open my routine" : "Build my routine"} <ArrowRight /></Button>
            <p className="self-center text-sm text-cream/55">Saved on your phone. No account needed.</p>
          </div>
        </div>

        <m.button type="button" onClick={() => setSheet("routine")} initial={{ opacity: 0, y: 30 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: "-80px" }} transition={{ duration: 0.8, ease: [0.2, 0.8, 0.2, 1] }}
          className="mx-auto w-full max-w-[400px] rounded-[34px] bg-cream p-5 text-left text-ink shadow-[0_50px_100px_-40px_rgba(0,0,0,.6)]" aria-label="Open my routine">
          <div className="grid grid-cols-2 gap-1 rounded-full bg-sand/70 p-1 text-sm font-semibold">
            <span className={cn("flex items-center justify-center gap-2 rounded-full py-2", w === "am" ? "bg-paper shadow-sm" : "text-ink/55")}><Sun className="size-4 text-clay" />Morning</span>
            <span className={cn("flex items-center justify-center gap-2 rounded-full py-2", w === "pm" ? "bg-paper shadow-sm" : "text-ink/55")}><Moon className="size-4 text-moss" />Night</span>
          </div>
          <div className="mt-4 flex items-center justify-between">
            <b className="font-serif text-xl font-normal">{w === "am" ? "Morning" : "Night"} routine</b>
            <span className="flex items-center gap-1 text-xs font-bold text-clay"><Flame className="size-3.5" />{st} days</span>
          </div>
          <div className="mt-3 grid gap-2">
            {rows.map(([k, n, d], i) => (
              <div key={i} className={cn("flex items-center gap-3 rounded-2xl p-3 ring-1", d ? "bg-moss/[.07] ring-moss/20" : "bg-paper ring-line")}>
                <span className={cn("grid size-8 place-items-center rounded-full border-2 text-xs font-bold", d ? "border-moss bg-moss text-cream" : "border-line text-muted")}>{d ? <Check className="size-4" /> : i + 1}</span>
                <span className="min-w-0"><small className="block text-[0.6rem] font-bold uppercase tracking-[0.16em] text-clay">{k}</small><b className={cn("line-clamp-1 text-sm font-semibold", d && "text-ink/50 line-through")}>{n}</b></span>
              </div>
            ))}
            {has && !rows.length && <p className="rounded-2xl bg-paper p-4 text-sm text-muted">No {w === "am" ? "morning" : "night"} steps yet.</p>}
          </div>
          <p className="mt-3 text-center text-xs font-semibold text-muted">{doneN} of {rows.length} done</p>
        </m.button>
      </div>
    </section>
  );
}
