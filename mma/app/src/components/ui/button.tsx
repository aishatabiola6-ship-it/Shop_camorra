import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

// shadcn/ui button, in Mma's colours
export const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full text-sm font-semibold transition-all duration-200 disabled:pointer-events-none disabled:opacity-50 [&_svg]:size-4 [&_svg]:shrink-0 active:scale-[.98]",
  {
    variants: {
      variant: {
        default: "bg-ink text-cream hover:bg-ink-2 shadow-[0_10px_30px_-12px_rgba(31,43,37,.6)]",
        clay: "bg-clay text-white hover:bg-[#a5562f] shadow-[0_12px_30px_-12px_rgba(184,101,61,.8)]",
        outline: "border border-ink/20 bg-transparent hover:bg-ink hover:text-cream",
        ghost: "hover:bg-ink/5",
        light: "bg-paper text-ink hover:bg-white shadow-sm",
        glass: "border border-white/25 bg-white/10 text-white backdrop-blur hover:bg-white/20",
      },
      size: { default: "h-11 px-6", sm: "h-9 px-4 text-xs", lg: "h-13 px-8 text-[0.95rem]", icon: "size-10" },
    },
    defaultVariants: { variant: "default", size: "default" },
  },
);

export function Button({ className, variant, size, asChild, ...props }: ComponentProps<"button"> & VariantProps<typeof buttonVariants> & { asChild?: boolean }) {
  const C = asChild ? Slot : "button";
  return <C className={cn(buttonVariants({ variant, size }), className)} {...props} />;
}
