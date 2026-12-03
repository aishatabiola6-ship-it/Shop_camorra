import * as D from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

// shadcn/ui-style sheet (slides in from the right) and dialog, on Radix Dialog
export function Sheet({ open, onOpenChange, title, children, footer, back, className }: {
  open: boolean; onOpenChange: (o: boolean) => void; title: ReactNode; children: ReactNode; footer?: ReactNode; back?: ReactNode; className?: string;
}) {
  return (
    <D.Root open={open} onOpenChange={onOpenChange}>
      <D.Portal>
        <D.Overlay className="fixed inset-0 z-[70] bg-ink/40 backdrop-blur-[3px] data-[state=open]:animate-[fade-in_.25s] data-[state=closed]:animate-[fade-out_.2s]" />
        <D.Content aria-describedby={undefined} className={cn("fixed inset-y-0 right-0 z-[71] flex w-full max-w-[480px] flex-col bg-cream shadow-2xl outline-none data-[state=open]:animate-[sheet-in_.35s_cubic-bezier(.2,.8,.2,1)] data-[state=closed]:animate-[sheet-out_.25s_ease-in]", className)}>
          <div className="flex items-center gap-3 border-b border-line px-5 py-4">
            {back}
            <D.Title className="flex-1 font-serif text-2xl">{title}</D.Title>
            <D.Close className="grid size-10 place-items-center rounded-full transition hover:bg-ink/5" aria-label="Close"><X className="size-5" /></D.Close>
          </div>
          <div className="flex-1 overflow-y-auto overscroll-contain px-5 py-5">{children}</div>
          {footer && <div className="border-t border-line bg-paper/70 px-5 py-4 pb-[max(1rem,env(safe-area-inset-bottom))] backdrop-blur">{footer}</div>}
        </D.Content>
      </D.Portal>
    </D.Root>
  );
}

export function Modal({ open, onOpenChange, title, children, className }: { open: boolean; onOpenChange: (o: boolean) => void; title: string; children: ReactNode; className?: string }) {
  return (
    <D.Root open={open} onOpenChange={onOpenChange}>
      <D.Portal>
        <D.Overlay className="fixed inset-0 z-[70] bg-ink/45 backdrop-blur-[3px] data-[state=open]:animate-[fade-in_.25s]" />
        <D.Content aria-describedby={undefined} className={cn("fixed left-1/2 top-1/2 z-[71] max-h-[92dvh] w-[min(980px,calc(100%-24px))] -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-[28px] bg-paper shadow-2xl outline-none data-[state=open]:animate-[pop-in_.3s_cubic-bezier(.2,.8,.2,1)]", className)}>
          <D.Title className="sr-only">{title}</D.Title>
          <D.Close className="absolute right-3 top-3 z-10 grid size-10 place-items-center rounded-full bg-paper/90 backdrop-blur transition hover:bg-white" aria-label="Close"><X className="size-5" /></D.Close>
          {children}
        </D.Content>
      </D.Portal>
    </D.Root>
  );
}
