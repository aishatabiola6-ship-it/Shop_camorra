import { AnimatePresence, m } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Check, Droplets, FlaskConical, Mail, ShieldCheck, Sparkles, Sun, X } from "lucide-react";
import { CodeCard, Spinner } from "./CodeCard";
import { toast } from "sonner";
import { useApp } from "@/lib/state";
import { fn } from "@/lib/api";
import { cn, money, store } from "@/lib/utils";
import { PLACES } from "@/lib/config";
import { Button } from "./ui/button";
import { Input, Field } from "./ui/input";
import { InputOTP, InputOTPGroup, InputOTPSlot } from "./ui/input-otp";
import { ShimmerButton } from "./ui/shimmer-button";
import { Logo } from "./icons";

const STEPS = ["Welcome", "Your skin", "Join", "Code", "Done"];
const IMAGES = ["img/p/lifestyle-foam.jpg", "img/p/lifestyle-yttp.jpg", "img/p/anua-lineup.jpg", "img/p/kojic-range.jpg", "img/p/skin1004-set.jpg"];

export default function Welcome() {
  const { welcomeOpen, setWelcomeOpen, settings, welcome, saveWelcome } = useApp();
  const [step, setStep] = useState(0);
  const [dir, setDir] = useState(1);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [demo, setDemo] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [login, setLogin] = useState(false);
  const [wait, setWait] = useState(0);
  const [result, setResult] = useState<{ code: string; value: number; name?: string | null; used?: boolean; returning?: boolean } | null>(null);
  const timer = useRef<number>(0);
  const otpRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (welcomeOpen) {
      document.documentElement.style.overflow = "hidden";
      if (welcome) { setResult({ code: welcome.code, value: welcome.value, name: welcome.name, used: welcome.used, returning: true }); setStep(4); }
      else if (step === 4) setStep(0);
    } else document.documentElement.style.overflow = "";
  }, [welcomeOpen]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => () => clearInterval(timer.current), []);
  const startWait = (s = 45) => {
    setWait(s); clearInterval(timer.current);
    timer.current = window.setInterval(() => setWait((w) => { if (w <= 1) { clearInterval(timer.current); return 0; } return w - 1; }), 1000);
  };

  const go = (n: number) => { setDir(n > step ? 1 : -1); setErr(""); setStep(n); };
  const close = () => { store.set("mmaSeenWelcome", true); setWelcomeOpen(false); };
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === "Escape" && welcomeOpen) close(); };
    addEventListener("keydown", k); return () => removeEventListener("keydown", k);
  });

  async function start(resend = false) {
    const e = email.trim().toLowerCase();
    if (!resend) {
      if (!login && name.trim().length < 2) { setErr("Please tell us your first name."); return; }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e)) { setErr("Please check your email address."); return; }
    }
    setBusy(true); setErr("");
    const r = await fn<{ sent?: boolean; demo_code?: string }>("mma-signup", { action: "start", email: e, name: name.trim() });
    setBusy(false);
    if (r.error) {
      setErr({ bad_email: "Please check your email address.", wait: "We just sent you a code. Please wait a moment before asking for another.", email_failed: "We couldn't send the email. Please check the address and try again.", offline: "We couldn't connect. Check your internet and try again." }[r.error] ?? "Something went wrong. Please try again.");
      if (r.error === "wait" && !resend) { go(3); startWait(30); }
      return;
    }
    setSent(!!r.sent); setDemo(r.demo_code ?? null); setOtp(""); startWait();
    if (resend) toast.success("We've sent you a new code"); else go(3);
  }

  async function verify(code: string) {
    if (code.length !== 6) return;
    setBusy(true); setErr("");
    const r = await fn<{ code?: string; value?: number; name?: string; used?: boolean; returning?: boolean; left?: number }>("mma-signup", { action: "verify", email: email.trim().toLowerCase(), otp: code });
    setBusy(false);
    if (r.error) {
      setOtp(""); setTimeout(() => otpRef.current?.focus(), 30);
      setErr(r.error === "wrong_code" ? `That code isn't right. ${r.left ? `${r.left} ${r.left === 1 ? "try" : "tries"} left.` : ""}`
        : { expired: "That code has expired. Ask for a new one below.", too_many: "Too many tries. Ask for a new code below.", no_code: "Ask for a new code below.", offline: "We couldn't connect. Check your internet and try again." }[r.error] ?? "Something went wrong. Please try again.");
      return;
    }
    const w = { code: r.code!, value: r.value ?? settings.welcome_value, name: r.name ?? name, email: email.trim().toLowerCase(), used: !!r.used };
    saveWelcome(w); store.set("mmaSeenWelcome", true); sessionStorage.setItem("mmaHello", "1");
    const a = store.get<Record<string, string>>("mmaAddr", {});
    store.set("mmaAddr", { ...a, name: a.name || name.trim(), email: a.email || w.email });
    setResult({ ...w, returning: r.returning });
    go(4);
  }

  const first = (result?.name || name).trim().split(" ")[0];

  return (
    <AnimatePresence>
      {welcomeOpen && (
        <m.div key="welcome" role="dialog" aria-modal="true" aria-label="Welcome to Mma Skin Studio" className="fixed inset-0 z-[90] flex bg-cream"
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.35 } }}>
          {/* image side */}
          <div className="relative hidden w-[46%] overflow-hidden bg-ink lg:block">
            <AnimatePresence initial={false}>
              <m.img key={step} src={IMAGES[step]} alt="" className="absolute inset-0 size-full object-cover"
                initial={{ opacity: 0, scale: 1.08 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} transition={{ duration: 1.1, ease: [0.2, 0.8, 0.2, 1] }} />
            </AnimatePresence>
            <div className="absolute inset-0 bg-gradient-to-t from-ink/80 via-ink/10 to-ink/30" />
            <div className="absolute left-10 top-9"><Logo light /></div>
            <div className="absolute inset-x-10 bottom-10 text-cream">
              <p className="font-serif text-3xl italic leading-tight">“Healthy skin is a habit you build, one gentle step at a time.”</p>
              <p className="mt-3 text-xs font-semibold uppercase tracking-[0.24em] text-cream/70">{PLACES.map((p) => p.name).join(" · ")} · Online</p>
            </div>
          </div>

          {/* content side */}
          <div className="relative flex flex-1 flex-col overflow-y-auto">
            <div className="flex items-center justify-between px-5 pt-5 sm:px-10 sm:pt-8">
              <div className="lg:hidden"><Logo /></div>
              <div className="hidden gap-2 lg:flex" aria-hidden>
                {STEPS.map((s, i) => <span key={s} className={cn("h-1.5 rounded-full transition-all duration-500", i === step ? "w-10 bg-clay" : i < step ? "w-4 bg-ink/40" : "w-4 bg-ink/15")} />)}
              </div>
              <button onClick={close} className="group inline-flex items-center gap-1.5 rounded-full px-3 py-2 text-sm font-semibold text-ink/70 transition hover:bg-ink/5 hover:text-ink">
                {step === 4 ? <><X className="size-4" /> Close</> : <>Skip to the shop <ArrowRight className="size-4 transition group-hover:translate-x-0.5" /></>}
              </button>
            </div>
            <div className="flex gap-1.5 px-5 pt-4 lg:hidden" aria-hidden>
              {STEPS.map((s, i) => <span key={s} className={cn("h-1 flex-1 rounded-full transition-all duration-500", i <= step ? "bg-clay" : "bg-ink/10")} />)}
            </div>

            <div className="relative flex flex-1 items-center px-5 py-8 sm:px-10 lg:px-16">
              <AnimatePresence mode="wait" custom={dir}>
                <m.div key={step} custom={dir} className="mx-auto w-full max-w-[520px]"
                  initial={{ opacity: 0, x: dir * 40 }} animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: dir * -40 }} transition={{ duration: 0.45, ease: [0.2, 0.8, 0.2, 1] }}>

                  {step === 0 && <div className="min-h-[40vh]" />}

                  {step === 1 && (
                    <div>
                      <span className="kicker">A little about skincare</span>
                      <h2 className="mt-3 text-[clamp(2.2rem,5.5vw,3.6rem)]">Good skin is a <em className="text-clay">routine</em>, not a miracle.</h2>
                      <p className="mt-4 leading-relaxed text-muted">Start by knowing your skin type: oily, dry, combination or sensitive. Then keep it simple and consistent. Four steps do most of the work:</p>
                      <div className="mt-6 grid grid-cols-2 gap-3">
                        {[
                          [Droplets, "Cleanse", "Wash off sweat, sunscreen and dirt, gently. Morning and night."],
                          [FlaskConical, "Treat", "A serum for your concern: dark spots, acne, dullness."],
                          [Sparkles, "Moisturise", "Every skin type needs it, oily skin too."],
                          [Sun, "Protect", "Sunscreen every morning. Melanin-rich skin needs it too: sun deepens dark marks."],
                        ].map(([I, t, d], i) => {
                          const Icon = I as typeof Sun;
                          return (
                            <m.div key={t as string} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 + i * 0.08 }}
                              className="rounded-3xl border border-line bg-paper p-4">
                              <div className="flex items-center gap-2"><span className="grid size-8 place-items-center rounded-full bg-blush text-clay"><Icon className="size-4" /></span><span className="text-[0.65rem] font-bold text-muted">0{i + 1}</span></div>
                              <b className="mt-3 block font-serif text-xl font-normal">{t as string}</b>
                              <p className="mt-1 text-[0.82rem] leading-snug text-muted">{d as string}</p>
                            </m.div>
                          );
                        })}
                      </div>
                      <p className="mt-5 flex gap-2 rounded-2xl bg-sand/70 p-4 text-sm leading-relaxed"><ShieldCheck className="mt-0.5 size-4 shrink-0 text-moss" /> Try one new product at a time, and give it 4 to 6 weeks before you judge it.</p>
                      <div className="mt-7 flex items-center gap-3">
                        <Button variant="ghost" size="icon" onClick={() => go(0)} aria-label="Back"><ArrowLeft /></Button>
                        <Button size="lg" onClick={() => go(2)}>Next <ArrowRight /></Button>
                      </div>
                    </div>
                  )}

                  {step === 2 && (
                    <form onSubmit={(e) => { e.preventDefault(); start(); }} noValidate>
                      {login ? <>
                        <span className="kicker">Welcome back</span>
                        <h2 className="mt-3 text-[clamp(2.2rem,5.5vw,3.6rem)]">Log in to <em className="text-clay">Mma.</em></h2>
                        <p className="mt-4 leading-relaxed text-muted">Enter the email you joined with. We'll send you a 6-digit code. No password needed.</p>
                      </> : <>
                        <span className="kicker">Join Mma</span>
                        <h2 className="mt-3 text-[clamp(2.2rem,5.5vw,3.6rem)]">Get <em className="text-clay">{money(settings.welcome_value)} off</em> your first order.</h2>
                        <p className="mt-4 leading-relaxed text-muted">Sign up with your email. We'll send you a 6-digit code to confirm it's you, then your welcome gift.</p>
                      </>}
                      <div className="mt-7 grid gap-4">
                        {!login && <Field label="First name"><Input value={name} onChange={(e) => setName(e.target.value)} autoComplete="given-name" placeholder="e.g. Amaka" autoFocus /></Field>}
                        <Field label="Email"><Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" placeholder="you@example.com" inputMode="email" autoFocus={login} /></Field>
                      </div>
                      {login
                        ? <p className="mt-3 text-sm text-muted">New here? <button type="button" className="font-semibold text-clay underline underline-offset-4" onClick={() => { setLogin(false); setErr(""); }}>Join and get {money(settings.welcome_value)} off</button></p>
                        : <p className="mt-3 text-sm text-muted">Already a member? <button type="button" className="font-semibold text-clay underline underline-offset-4" onClick={() => { setLogin(true); setErr(""); }}>Log in</button></p>}
                      {err && <p role="alert" className="mt-4 text-sm font-medium text-red-700">{err}</p>}
                      <div className="mt-7 flex items-center gap-3">
                        <Button type="button" variant="ghost" size="icon" onClick={() => go(login ? 0 : 1)} aria-label="Back"><ArrowLeft /></Button>
                        <ShimmerButton type="submit" disabled={busy}>{busy ? <Spinner /> : <Mail />} {login ? "Send my login code" : "Send my code"}</ShimmerButton>
                      </div>
                      <p className="mt-5 text-xs text-muted">We only email you about your orders and offers. No spam.</p>
                    </form>
                  )}

                  {step === 3 && (
                    <div>
                      <span className="kicker">Check your email</span>
                      <h2 className="mt-3 text-[clamp(2.2rem,5.5vw,3.4rem)]">Enter your code</h2>
                      <p className="mt-4 leading-relaxed text-muted">We sent a 6-digit code to <b className="text-ink">{email.trim().toLowerCase()}</b>. It works for 15 minutes. Check your spam folder if it's not there.</p>
                      {demo && !sent && (
                        <p className="mt-4 rounded-2xl border border-dashed border-clay/50 bg-blush/40 p-3 text-sm">Email sending isn't switched on yet, so here's your code for now: <b className="tracking-[0.2em]">{demo}</b></p>
                      )}
                      <div className="mt-7">
                        <InputOTP ref={otpRef} maxLength={6} value={otp} onChange={(v) => { setOtp(v.replace(/\D/g, "")); setErr(""); }} onComplete={verify} disabled={busy} autoFocus pattern="^[0-9]*$" inputMode="numeric">
                          <InputOTPGroup>{[0, 1, 2, 3, 4, 5].map((i) => <InputOTPSlot key={i} index={i} />)}</InputOTPGroup>
                        </InputOTP>
                      </div>
                      {err && <p role="alert" className="mt-4 text-sm font-medium text-red-700">{err}</p>}
                      <div className="mt-7 flex flex-wrap items-center gap-3">
                        <Button type="button" variant="ghost" size="icon" onClick={() => go(2)} aria-label="Change email"><ArrowLeft /></Button>
                        <Button size="lg" disabled={busy || otp.length !== 6} onClick={() => verify(otp)}>{busy ? <Spinner /> : <Check />} Confirm</Button>
                        <button type="button" className="text-sm font-semibold text-clay underline-offset-4 hover:underline disabled:text-muted disabled:no-underline" disabled={wait > 0 || busy} onClick={() => start(true)}>
                          {wait > 0 ? `Send a new code in ${wait}s` : "Send a new code"}
                        </button>
                      </div>
                    </div>
                  )}

                  {step === 4 && result && (
                    <div className="text-center lg:text-left">
                      <m.div initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: "spring", stiffness: 260, damping: 18, delay: 0.1 }}
                        className="mx-auto mb-6 grid size-16 place-items-center rounded-full bg-moss text-cream lg:mx-0"><Check className="size-8" /></m.div>
                      <span className="kicker">{result.returning ? "Welcome back" : "You're in"}</span>
                      <h2 className="mt-3 text-[clamp(2.4rem,6vw,4rem)]">{result.returning ? "Good to see you" : "Welcome"}{first ? <>, <em className="text-clay">{first}</em></> : null}.</h2>
                      <p className="mt-4 leading-relaxed text-muted">
                        {result.used ? "You've already used your welcome code. Book a consultation to get a new product code."
                          : <>Thank you for joining Mma Skin Studio. Here's <b className="text-ink">{money(result.value)} off</b> your first order.{sent && !result.returning ? " We've emailed it to you too." : ""}</>}
                      </p>
                      {!result.used && <CodeCard code={result.code} value={result.value} />}
                      <div className="mt-8 flex flex-wrap justify-center gap-3 lg:justify-start">
                        <ShimmerButton onClick={() => { close(); setTimeout(() => document.getElementById("shop")?.scrollIntoView({ behavior: "smooth" }), 250); }}>Start shopping <ArrowRight /></ShimmerButton>
                        <Button variant="outline" size="lg" onClick={() => { close(); setTimeout(() => document.getElementById("consult")?.scrollIntoView({ behavior: "smooth" }), 250); }}>Book a consultation</Button>
                      </div>
                    </div>
                  )}
                </m.div>
              </AnimatePresence>
            </div>
          </div>
          {/* step 0: full-screen photo, like a story cover */}
          <AnimatePresence>
            {step === 0 && (
              <m.div key="hero" className="absolute inset-0 z-10 overflow-hidden bg-ink text-cream" exit={{ opacity: 0, transition: { duration: 0.5 } }} data-testid="welcome-hero">
                <m.img src={IMAGES[0]} alt="" className="absolute inset-0 size-full object-cover object-[center_25%]"
                  initial={{ scale: 1.12 }} animate={{ scale: 1 }} transition={{ duration: 7, ease: [0.2, 0.8, 0.2, 1] }} />
                <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(58,38,34,.4)_0%,rgba(58,38,34,0)_22%,rgba(58,38,34,0)_40%,rgba(58,38,34,.93)_80%)] lg:bg-[linear-gradient(90deg,rgba(58,38,34,.9)_0%,rgba(58,38,34,.55)_45%,rgba(58,38,34,.05)_80%)]" />
                <div className="absolute inset-x-0 top-0 flex items-center justify-between px-5 pt-5 sm:px-10 sm:pt-8">
                  <Logo light />
                  <button onClick={close} className="group inline-flex items-center gap-1.5 rounded-full px-3 py-2 text-sm font-semibold text-cream/85 transition hover:bg-white/10 hover:text-white">
                    Skip to the shop <ArrowRight className="size-4 transition group-hover:translate-x-0.5" />
                  </button>
                </div>
                <div className="absolute inset-x-5 top-[68px] flex gap-1.5 sm:inset-x-10 sm:top-[88px] lg:hidden" aria-hidden>
                  {STEPS.map((s, i) => <span key={s} className={cn("h-[3px] flex-1 rounded-full", i === 0 ? "bg-white" : "bg-white/30")} />)}
                </div>
                <div className="absolute inset-x-0 bottom-0 px-6 pb-[max(2rem,env(safe-area-inset-bottom))] sm:px-10 lg:bottom-6 lg:max-w-[640px] lg:px-16 lg:pb-14">
                  {[
                    <span key="g" className="inline-flex items-center gap-1.5 rounded-full bg-white/[.18] px-3.5 py-2 text-[0.8rem] font-bold backdrop-blur-md">🎁 {money(settings.welcome_value)} off your first order</span>,
                    <h1 key="h" className="mt-4 text-[clamp(3rem,13vw,5.4rem)] text-white">Skin that feels like <em className="text-clay-2">you</em> again.</h1>,
                    <p key="p" className="mt-4 max-w-[460px] text-[1.02rem] leading-relaxed text-cream/85">A Lagos skin studio. A licensed esthetician. A routine made for your skin.</p>,
                    <div key="b" className="mt-7 flex flex-col gap-3 sm:flex-row sm:items-center">
                      <button onClick={() => { setLogin(false); go(1); }} data-testid="welcome-begin" className="inline-flex h-14 items-center justify-center gap-2 rounded-full bg-white px-9 text-base font-bold text-ink shadow-[0_18px_40px_-16px_rgba(0,0,0,.6)] transition hover:bg-cream active:scale-[.98]">Let's begin <ArrowRight className="size-5" /></button>
                      <span className="text-center text-sm text-cream/75 sm:text-left">Already a member? <button onClick={() => { setLogin(true); go(2); }} data-testid="welcome-login" className="font-bold text-white underline underline-offset-4">Log in</button></span>
                    </div>,
                  ].map((el, i) => <m.div key={i} initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.25 + i * 0.12, duration: 0.7, ease: [0.2, 0.8, 0.2, 1] }}>{el}</m.div>)}
                </div>
              </m.div>
            )}
          </AnimatePresence>
        </m.div>
      )}
    </AnimatePresence>
  );
}

