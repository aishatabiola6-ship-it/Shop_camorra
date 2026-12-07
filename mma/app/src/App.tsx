import { lazy, Suspense, useEffect, useState } from "react";
import { Toaster } from "sonner";
import { AppProvider, useApp } from "@/lib/state";
import { store } from "@/lib/utils";
import { TopBar, Nav, Hero, Brands } from "@/sections/Top";
import { Concerns, Consult, Faq, Footer, JoinBand, WhatsAppFloat } from "@/sections/Middle";
import { Gallery } from "@/sections/Gallery";
import { Shop } from "@/sections/Shop";
import { RoutineBand } from "@/sections/RoutineBand";

// Pop-ups load only when they're first opened, so the page itself downloads less.
const Welcome = lazy(() => import("@/components/Welcome"));
const ProductModal = lazy(() => import("@/components/Product").then((m) => ({ default: m.ProductModal })));
const BagSheet = lazy(() => import("@/components/Product").then((m) => ({ default: m.BagSheet })));
const CheckoutSheet = lazy(() => import("@/components/Checkout").then((m) => ({ default: m.CheckoutSheet })));
const BookSheet = lazy(() => import("@/components/Book").then((m) => ({ default: m.BookSheet })));
const WelcomeBack = lazy(() => import("@/components/WelcomeBack"));
const RoutineSheet = lazy(() => import("@/components/Routine").then((m) => ({ default: m.RoutineSheet })));

/** Mounts its child the first time `on` becomes true, then keeps it (so closing animations still run). */
function Once({ on, children }: { on: boolean; children: React.ReactNode }) {
  const [seen, setSeen] = useState(on);
  useEffect(() => { if (on) setSeen(true); }, [on]);
  return seen ? <Suspense fallback={null}>{children}</Suspense> : null;
}

function Overlays() {
  const { sheet, setSheet, product, welcomeOpen, setWelcomeOpen, welcome } = useApp();
  // members coming back: a short "Good evening, Amara" screen, once per visit
  const [hello] = useState(() => !!welcome?.name && !sessionStorage.getItem("mmaHello"));
  // first visit: open the welcome pages once
  useEffect(() => {
    if (!store.get("mmaSeenWelcome", false) && !welcome) {
      const t = setTimeout(() => setWelcomeOpen(true), 350);
      return () => clearTimeout(t);
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // links ending in #routine (for example from the calendar reminders) open the routine
  useEffect(() => {
    const go = () => { if (location.hash === "#routine") { setSheet("routine"); history.replaceState(null, "", location.pathname + location.search); } };
    go(); addEventListener("hashchange", go); return () => removeEventListener("hashchange", go);
  }, [setSheet]);
  return (
    <>
      <Once on={!!product}><ProductModal /></Once>
      <Once on={sheet === "bag"}><BagSheet /></Once>
      <Once on={sheet === "checkout"}><CheckoutSheet /></Once>
      <Once on={sheet === "book"}><BookSheet /></Once>
      <Once on={sheet === "routine"}><RoutineSheet /></Once>
      <Once on={welcomeOpen}><Welcome /></Once>
      {hello && <Suspense fallback={null}><WelcomeBack /></Suspense>}
    </>
  );
}

export default function App() {
  return (
    <AppProvider>
      <TopBar />
      <Nav />
      <main>
        <Hero />
        <Brands />
        <Concerns />
        <Gallery />
        <Consult />
        <Shop />
        <RoutineBand />
        <Faq />
        <JoinBand />
      </main>
      <Footer />
      <WhatsAppFloat />
      <Overlays />
      <Toaster position="top-center" toastOptions={{ classNames: { toast: "!rounded-2xl !bg-ink !text-cream !border-0 !font-sans", actionButton: "!bg-clay !text-white !rounded-full" } }} />
    </AppProvider>
  );
}
