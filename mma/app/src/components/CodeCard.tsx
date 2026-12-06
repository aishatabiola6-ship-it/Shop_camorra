import { m } from "motion/react";
import { useState } from "react";
import { Check, Copy, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { cn, money } from "@/lib/utils";

export function CodeCard({ code, value, label = "Welcome gift", note = "Your first order · works once" }: { code: string; value: number; label?: string; note?: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <m.div initial={{ opacity: 0, y: 16, rotate: -1.5 }} animate={{ opacity: 1, y: 0, rotate: 0 }} transition={{ delay: 0.25, type: "spring", stiffness: 140, damping: 16 }}
      className="relative mt-7 overflow-hidden rounded-[26px] bg-ink p-6 text-left text-cream shadow-[0_30px_60px_-30px_rgba(58,38,34,.8)]">
      <div aria-hidden className="absolute -right-16 -top-16 size-48 rounded-full bg-[radial-gradient(circle,rgba(227,162,124,.55),transparent_65%)]" />
      <div aria-hidden className="absolute -left-3 top-1/2 size-6 -translate-y-1/2 rounded-full bg-cream" />
      <div aria-hidden className="absolute -right-3 top-1/2 size-6 -translate-y-1/2 rounded-full bg-cream" />
      <div className="relative flex items-start justify-between gap-4">
        <div>
          <small className="text-[0.65rem] font-bold uppercase tracking-[0.24em] text-clay-2">{label}</small>
          <div className="mt-1 font-serif text-4xl">{money(value)} off</div>
          <small className="text-cream/60">{note}</small>
        </div>
        <Sparkles className="size-6 text-clay-2" />
      </div>
      <div className="relative mt-5 flex items-center justify-between gap-3 rounded-2xl border border-dashed border-cream/30 bg-white/5 px-4 py-3">
        <b className="whitespace-nowrap font-mono text-[0.95rem] tracking-[0.12em] min-[400px]:text-lg sm:text-xl sm:tracking-[0.18em]" data-testid="welcome-code">{code}</b>
        <button type="button" onClick={() => navigator.clipboard?.writeText(code).then(() => { setCopied(true); toast.success("Code copied"); setTimeout(() => setCopied(false), 1800); }, () => {})}
          className="inline-flex items-center gap-1.5 rounded-full bg-cream px-3.5 py-2 text-xs font-bold text-ink transition hover:bg-white">
          {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />} {copied ? "Copied" : "Copy"}
        </button>
      </div>
    </m.div>
  );
}

export const Spinner = ({ className }: { className?: string }) => <span className={cn("inline-block size-4 animate-spin rounded-full border-2 border-current border-r-transparent", className)} />;
