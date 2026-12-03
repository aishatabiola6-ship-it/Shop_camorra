import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

// Magic UI marquee: content scrolls forever; pauses on hover
export function Marquee({ children, className, reverse, duration = 40, repeat = 3 }: { children: ReactNode; className?: string; reverse?: boolean; duration?: number; repeat?: number }) {
  return (
    <div className={cn("group flex overflow-hidden [--gap:3rem] [gap:var(--gap)]", className)} style={{ ["--duration" as string]: `${duration}s` }}>
      {Array.from({ length: repeat }, (_, i) => (
        <div key={i} aria-hidden={i > 0} className={cn("flex shrink-0 animate-marquee items-center justify-around [gap:var(--gap)] group-hover:[animation-play-state:paused]", reverse && "[animation-direction:reverse]")}>
          {children}
        </div>
      ))}
    </div>
  );
}
