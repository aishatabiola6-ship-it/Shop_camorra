import { motion, useInView } from "motion/react";
import { useRef, type ReactNode } from "react";

// Magic UI blur-fade: fades and un-blurs in when scrolled into view
export function BlurFade({ children, delay = 0, y = 14, className, as = "div" }: { children: ReactNode; delay?: number; y?: number; className?: string; as?: "div" | "section" | "li" }) {
  const ref = useRef<HTMLDivElement>(null);
  const seen = useInView(ref, { once: true, margin: "-60px" });
  const M = motion[as] as typeof motion.div;
  return (
    <M ref={ref} className={className} initial={{ opacity: 0, y, filter: "blur(8px)" }} animate={seen ? { opacity: 1, y: 0, filter: "blur(0px)" } : undefined} transition={{ duration: 0.6, delay, ease: [0.2, 0.8, 0.2, 1] }}>
      {children}
    </M>
  );
}
