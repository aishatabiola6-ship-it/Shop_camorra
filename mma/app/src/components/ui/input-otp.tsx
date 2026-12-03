import { OTPInput, OTPInputContext } from "input-otp";
import { useContext, type ComponentProps } from "react";
import { cn } from "@/lib/utils";

// shadcn/ui input-otp
export function InputOTP({ className, containerClassName, ...props }: ComponentProps<typeof OTPInput> & { containerClassName?: string }) {
  return <OTPInput containerClassName={cn("flex items-center gap-2 has-[:disabled]:opacity-50", containerClassName)} className={cn("disabled:cursor-not-allowed", className)} {...props} />;
}
export function InputOTPGroup({ className, ...props }: ComponentProps<"div">) {
  return <div className={cn("flex items-center gap-2 sm:gap-3", className)} {...props} />;
}
export function InputOTPSlot({ index, className, ...props }: ComponentProps<"div"> & { index: number }) {
  const ctx = useContext(OTPInputContext);
  const { char, hasFakeCaret, isActive } = ctx?.slots[index] ?? {};
  return (
    <div
      data-active={isActive}
      className={cn(
        "relative flex size-12 items-center justify-center rounded-2xl border border-line bg-paper font-serif text-2xl transition-all sm:size-14 sm:text-3xl",
        "data-[active=true]:z-10 data-[active=true]:border-clay data-[active=true]:ring-4 data-[active=true]:ring-clay/15",
        className,
      )}
      {...props}
    >
      {char}
      {hasFakeCaret && <div className="pointer-events-none absolute inset-0 flex items-center justify-center"><div className="h-6 w-px animate-pulse bg-ink" /></div>}
    </div>
  );
}
