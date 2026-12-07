import { AnimatePresence, m } from "motion/react";
import { useEffect, useState } from "react";
import { ArrowRight, Flame, Moon, Sun } from "lucide-react";
import { useApp } from "@/lib/state";
import { dayLong, lagos } from "@/lib/utils";
import { isDone, nowWhen, stepsFor, streak, today, useRoutine } from "@/lib/routine";
import { Logo } from "./icons";

const KEY = "mmaHello";

/** For people who've joined: a short "welcome back" screen when the site opens, like opening an app, with a shortcut to today's routine. Shown once per visit. */
export default function WelcomeBack() {
  const { welcome, setSheet } = useApp();
  const r = useRoutine();
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!welcome?.name || sessionStorage.getItem(KEY)) return;
    sessionStorage.setItem(KEY, "1");
    setOpen(true);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { document.documentElement.style.overflow = open ? "hidden" : ""; }, [open]);

  const first = (welcome?.name || "").trim().split(" ")[0];
  const h = lagos().getUTCHours();
  const hello = h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
  const w = nowWhen(), steps = stepsFor(r, w), done = steps.filter((s) => isDone(r, s.id, w)).length, st = streak(r);
  const close = (then?: () => void) => { setOpen(false); if (then) setTimeout(then, 260); };

  return (
    <AnimatePresence>
      {open && (
        <m.div role="dialog" aria-modal="true" aria-label={`${hello}, ${first}`} data-testid="welcome-back"
          className="fixed inset-0 z-[95] flex flex-col overflow-hidden bg-ink text-cream"
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.35 } }}>
          <m.img src="img/p/lifestyle-foam.jpg" alt="" className="absolute inset-0 size-full object-cover object-[center_25%]"
            initial={{ scale: 1.12 }} animate={{ scale: 1 }} transition={{ duration: 6, ease: [0.2, 0.8, 0.2, 1] }} />
          <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(58,38,34,.45)_0%,rgba(58,38,34,.1)_25%,rgba(58,38,34,.55)_55%,rgba(58,38,34,.96)_85%)]" />
          <div className="relative flex items-center justify-between px-5 pt-5 sm:px-10 sm:pt-8">
            <Logo light />
            <button onClick={() => close()} className="rounded-full px-3 py-2 text-sm font-semibold text-cream/85 hover:bg-white/10">Skip</button>
          </div>
          <div className="relative mt-auto w-full max-w-[560px] px-6 pb-[max(2rem,env(safe-area-inset-bottom))] sm:px-10 lg:px-16 lg:pb-16">
            {[
              <p key="d" className="text-xs font-bold uppercase tracking-[0.24em] text-clay-2">{dayLong(today())}</p>,
              <h1 key="h" className="mt-3 text-[clamp(2.8rem,12vw,5rem)] text-white">{hello},<br /><em className="text-clay-2">{first}.</em></h1>,
              r.steps.length ? (
                <button key="c" onClick={() => close(() => setSheet("routine"))} data-testid="hello-routine"
                  className="mt-7 flex w-full items-center gap-4 rounded-[28px] bg-cream p-4 text-left text-ink shadow-[0_30px_60px_-30px_rgba(0,0,0,.7)] transition active:scale-[.99]">
                  <span className="grid size-14 shrink-0 place-items-center rounded-2xl bg-blush text-clay">{w === "am" ? <Sun className="size-6" /> : <Moon className="size-6" />}</span>
                  <span className="min-w-0 flex-1">
                    <b className="block font-serif text-xl font-normal">{w === "am" ? "Your morning routine" : "Your night routine"}</b>
                    <span className="mt-0.5 flex items-center gap-2 text-sm text-muted">{done} of {steps.length} done{st > 0 && <span className="flex items-center gap-1 font-bold text-clay"><Flame className="size-3.5" />{st} days</span>}</span>
                  </span>
                  <span className="grid size-11 shrink-0 place-items-center rounded-full bg-ink text-cream"><ArrowRight className="size-5" /></span>
                </button>
              ) : (
                <button key="c" onClick={() => close(() => setSheet("routine"))} className="mt-7 inline-flex h-14 items-center gap-2 rounded-full bg-white px-8 font-bold text-ink">Build my routine <ArrowRight className="size-5" /></button>
              ),
              <button key="s" onClick={() => close()} className="mt-4 w-full text-center text-sm font-semibold text-cream/80 underline-offset-4 hover:underline">Continue to the shop</button>,
            ].map((el, i) => <m.div key={i} initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 + i * 0.12, duration: 0.7, ease: [0.2, 0.8, 0.2, 1] }}>{el}</m.div>)}
          </div>
        </m.div>
      )}
    </AnimatePresence>
  );
}
