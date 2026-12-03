import { Toaster } from "sonner";
import { AppProvider } from "@/lib/state";
import { TopBar, Nav, Hero, Brands } from "@/sections/Top";
import { Concerns, Consult, Faq, Footer, JoinBand, WhatsAppFloat } from "@/sections/Middle";
import { Gallery } from "@/sections/Gallery";
import { Shop } from "@/sections/Shop";
import { Welcome } from "@/components/Welcome";
import { BagSheet, ProductModal } from "@/components/Product";
import { CheckoutSheet } from "@/components/Checkout";
import { BookSheet } from "@/components/Book";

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
        <Faq />
        <JoinBand />
      </main>
      <Footer />
      <WhatsAppFloat />
      <ProductModal />
      <BagSheet />
      <CheckoutSheet />
      <BookSheet />
      <Welcome />
      <Toaster position="top-center" toastOptions={{ classNames: { toast: "!rounded-2xl !bg-ink !text-cream !border-0 !font-sans", actionButton: "!bg-clay !text-white !rounded-full" } }} />
    </AppProvider>
  );
}
