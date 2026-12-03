import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/utils";

export function Input({ className, ...props }: ComponentProps<"input">) {
  return <input className={cn("h-12 w-full rounded-2xl border border-line bg-paper px-4 text-[0.95rem] outline-none transition placeholder:text-muted/60 focus:border-clay focus:ring-4 focus:ring-clay/10 aria-[invalid=true]:border-red-400 aria-[invalid=true]:ring-red-100", className)} {...props} />;
}
export function Select({ className, ...props }: ComponentProps<"select">) {
  return <select className={cn("h-12 w-full appearance-none rounded-2xl border border-line bg-paper bg-[url('data:image/svg+xml,%3Csvg%20xmlns=%22http://www.w3.org/2000/svg%22%20viewBox=%220%200%2024%2024%22%20fill=%22none%22%20stroke=%22%236c7066%22%20stroke-width=%222%22%3E%3Cpath%20d=%22m6%209%206%206%206-6%22/%3E%3C/svg%3E')] bg-[length:18px] bg-[right_14px_center] bg-no-repeat px-4 text-[0.95rem] outline-none transition focus:border-clay focus:ring-4 focus:ring-clay/10 aria-[invalid=true]:border-red-400", className)} {...props} />;
}
export function Textarea({ className, ...props }: ComponentProps<"textarea">) {
  return <textarea className={cn("w-full rounded-2xl border border-line bg-paper px-4 py-3 text-[0.95rem] outline-none transition placeholder:text-muted/60 focus:border-clay focus:ring-4 focus:ring-clay/10", className)} {...props} />;
}
export function Field({ label, hint, children, className }: { label: string; hint?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <label className={cn("grid gap-1.5", className)}>
      <span className="text-xs font-semibold text-ink/70">{label} {hint && <span className="font-normal text-muted">{hint}</span>}</span>
      {children}
    </label>
  );
}
