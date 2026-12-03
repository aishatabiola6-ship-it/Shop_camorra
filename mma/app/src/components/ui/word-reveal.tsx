import { motion } from "motion/react";
import { Fragment, type ReactNode } from "react";

// Aceternity "text generate": words rise in one after another. Wrap words to emphasise in *stars*.
export function WordReveal({ text, className, delay = 0, em }: { text: string; className?: string; delay?: number; em?: (w: ReactNode) => ReactNode }) {
  const words = text.split(" ");
  return (
    <span className={className}>
      {words.map((w, i) => {
        const strong = /^\*.*\*[.,!?]?$/.test(w);
        const clean = strong ? w.replace(/\*/g, "") : w;
        const node = strong && em ? em(clean) : clean;
        return (
          <Fragment key={i}>
            <span className="inline-block overflow-hidden pb-[0.12em] align-bottom">
              <motion.span className="inline-block" initial={{ y: "110%", opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ duration: 0.7, delay: delay + i * 0.06, ease: [0.2, 0.8, 0.2, 1] }}>
                {node}
              </motion.span>
            </span>
            {i < words.length - 1 && " "}
          </Fragment>
        );
      })}
    </span>
  );
}
