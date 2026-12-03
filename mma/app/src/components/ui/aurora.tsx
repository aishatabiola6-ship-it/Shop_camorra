import { cn } from "@/lib/utils";

// Aceternity-style aurora: soft moving colour behind a section
export function Aurora({ className }: { className?: string }) {
  return (
    <div aria-hidden className={cn("pointer-events-none absolute inset-0 overflow-hidden", className)}>
      <div className="absolute -left-[10%] -top-[30%] size-[60vmax] rounded-full bg-[radial-gradient(circle,rgba(227,162,124,.55),transparent_60%)] blur-3xl animate-[drift_18s_ease-in-out_infinite]" />
      <div className="absolute -right-[15%] top-[10%] size-[50vmax] rounded-full bg-[radial-gradient(circle,rgba(143,165,138,.45),transparent_60%)] blur-3xl animate-[drift_22s_ease-in-out_infinite_reverse]" />
      <div className="absolute bottom-[-30%] left-[30%] size-[45vmax] rounded-full bg-[radial-gradient(circle,rgba(241,217,201,.8),transparent_60%)] blur-3xl animate-[drift_26s_ease-in-out_infinite]" />
      <div className="grain absolute inset-0 opacity-[.18] mix-blend-multiply" />
    </div>
  );
}
