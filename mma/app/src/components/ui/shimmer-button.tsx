import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

// Magic UI shimmer button: a light sweep runs across the button
export function ShimmerButton({ className, children, ...props }: ComponentProps<"button">) {
  return (
    <button
      className={cn(
        "relative inline-flex h-13 items-center justify-center gap-2 overflow-hidden rounded-full bg-clay px-8 text-[0.95rem] font-semibold text-white shadow-[0_14px_34px_-12px_rgba(184,101,61,.85)] transition hover:-translate-y-0.5 active:translate-y-0 disabled:opacity-60 [&_svg]:size-4",
        "before:absolute before:inset-0 before:animate-shimmer before:bg-[linear-gradient(110deg,transparent_35%,rgba(255,255,255,.35)_50%,transparent_65%)] before:bg-[length:200%_100%]",
        className,
      )}
      {...props}
    >
      <span className="relative z-10 inline-flex items-center gap-2">{children}</span>
    </button>
  );
}
