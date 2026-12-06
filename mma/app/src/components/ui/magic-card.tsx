import { useRef, type ComponentProps } from "react";
import { cn } from "@/lib/utils";

// Magic UI "magic card": a soft spotlight follows the pointer
export function MagicCard({ className, children, glow = "rgba(192,98,106,.16)", ...props }: ComponentProps<"div"> & { glow?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  return (
    <div
      ref={ref}
      onPointerMove={(e) => {
        const r = ref.current!.getBoundingClientRect();
        ref.current!.style.setProperty("--mx", `${e.clientX - r.left}px`);
        ref.current!.style.setProperty("--my", `${e.clientY - r.top}px`);
      }}
      className={cn("group relative overflow-hidden", className)}
      {...props}
    >
      <div aria-hidden className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-300 group-hover:opacity-100" style={{ background: `radial-gradient(320px circle at var(--mx) var(--my), ${glow}, transparent 70%)` }} />
      {children}
    </div>
  );
}
