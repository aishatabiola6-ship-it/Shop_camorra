import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { sb, DEFAULT_SETTINGS, type Settings } from "./api";
import { store, lagos, ymd, fromYmd, hr, dayShort, type Product } from "./utils";

export type Line = { id: string; option: string | null; qty: number };
export type MyBooking = { code: string; day: string; hour: number; mode: string; place?: string | null; paid: boolean; used: boolean; tx_ref?: string; fee?: number };
export type MyWelcome = { code: string; value: number; name?: string | null; email: string; used: boolean };
export type Sheet = null | "bag" | "checkout" | "book" | "routine";

type Ctx = {
  products: Product[]; loaded: boolean; settings: Settings; byId: (id: string) => Product | undefined; reloadProducts: () => Promise<void>;
  bag: Line[]; bagCount: number; subtotal: number; inBag: (id: string) => number;
  add: (id: string, option?: string | null) => void; setQty: (i: number, d: number) => void; remove: (i: number) => void; clearBag: () => void;
  sheet: Sheet; setSheet: (s: Sheet) => void; product: string | null; openProduct: (id: string | null) => void;
  welcomeOpen: boolean; setWelcomeOpen: (b: boolean) => void;
  bookings: MyBooking[]; saveBookings: (b: MyBooking[]) => void; welcome: MyWelcome | null; saveWelcome: (w: MyWelcome | null) => void;
  myCodes: { code: string; value: number; kind: "welcome" | "consultation" }[];
  slots: Slots; loadSlots: () => Promise<boolean>; nextSlot: string | null;
  concern: string | null; setConcern: (c: string | null) => void;
};
type Slots = { taken: Set<string>; closed: Set<string>; loaded: boolean };

const C = createContext<Ctx>(null!);
export const useApp = () => useContext(C);

export function hoursOf(s: Settings) { const hs: number[] = []; for (let h = s.first_hour; h <= s.last_hour; h++) hs.push(h); return hs; }
export function hourOk(day: string, h: number) {
  const now = lagos();
  return !(day === ymd(now) && h * 60 < now.getUTCHours() * 60 + now.getUTCMinutes() + 60);
}
export function freeHours(s: Settings, sl: Slots, day: string) { return hoursOf(s).filter((h) => hourOk(day, h) && !sl.taken.has(day + "|" + h)); }
export function bookDays(s: Settings, sl: Slots) {
  const today = ymd(lagos()), out: string[] = [];
  for (let i = 0; i <= s.days_ahead && out.length < 21; i++) {
    const d = new Date(fromYmd(today).getTime() + i * 864e5), k = ymd(d);
    if (!s.open_days.includes(d.getUTCDay()) || sl.closed.has(k)) continue;
    if (i === 0 && !freeHours(s, sl, k).length) continue;
    out.push(k);
  }
  return out;
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [products, setProducts] = useState<Product[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [bag, setBag] = useState<Line[]>(() => store.get("mmaBag", []));
  const [sheet, setSheet] = useState<Sheet>(null);
  const [product, openProduct] = useState<string | null>(null);
  const [welcomeOpen, setWelcomeOpen] = useState(false);
  const [bookings, setBookings] = useState<MyBooking[]>(() => store.get("mmaBookings", []));
  const [welcome, setWelcome] = useState<MyWelcome | null>(() => store.get("mmaWelcome", null));
  const [slots, setSlots] = useState<Slots>({ taken: new Set(), closed: new Set(), loaded: false });
  const [concern, setConcern] = useState<string | null>(null);

  useEffect(() => store.set("mmaBag", bag), [bag]);
  const byId = useCallback((id: string) => products.find((p) => p.id === id), [products]);

  const reloadProducts = useCallback(async () => {
    const { data, error } = await sb.get<Product[]>("mma_products?select=*&order=sort");
    if (!error && data) {
      setProducts(data as Product[]);
      setBag((b) => b.filter((l) => { const p = (data as Product[]).find((x) => x.id === l.id); return p && (p.options?.length ? p.options.includes(l.option ?? "") : true); }));
    }
    setLoaded(true);
  }, []);

  const loadSlots = useCallback(async () => {
    const today = ymd(lagos()), end = ymd(new Date(fromYmd(today).getTime() + settings.days_ahead * 864e5));
    const [t, c] = await Promise.all([sb.rpc("mma_taken_slots", { d1: today, d2: end }), sb.get<{ day: string }[]>(`mma_closed_days?select=day&day=gte.${today}`)]);
    if (t.error) return false;
    setSlots({
      taken: new Set(((t.data as { day: string; hour: number }[]) || []).map((r) => r.day + "|" + r.hour)),
      closed: new Set(((c.data as { day: string }[]) || []).map((r) => r.day)),
      loaded: true,
    });
    return true;
  }, [settings.days_ahead]);

  useEffect(() => {
    (async () => {
      const { data } = await sb.get<Partial<Settings>[]>("mma_settings?select=*&id=eq.1");
      if (data?.[0]) setSettings({ ...DEFAULT_SETTINGS, ...data[0] });
      await reloadProducts();
    })();
  }, [reloadProducts]);
  useEffect(() => { loadSlots(); }, [loadSlots]);

  const inBag = useCallback((id: string) => bag.filter((x) => x.id === id).reduce((a, x) => a + x.qty, 0), [bag]);
  const add = useCallback((id: string, option: string | null = null) => {
    const p = products.find((x) => x.id === id); if (!p || p.stock <= 0) return;
    if (inBag(id) >= p.stock) { toast(`Only ${p.stock} in stock`); return; }
    setBag((b) => {
      const i = b.findIndex((x) => x.id === id && (x.option || null) === option);
      if (i >= 0) return b.map((x, j) => (j === i ? { ...x, qty: x.qty + 1 } : x));
      return [...b, { id, option, qty: 1 }];
    });
    toast.success(`${p.name} added to your bag`, { action: { label: "View bag", onClick: () => setSheet("bag") } });
  }, [products, inBag]);
  const setQty = useCallback((i: number, d: number) => {
    setBag((b) => {
      const l = b[i]; if (!l) return b;
      const p = products.find((x) => x.id === l.id);
      if (d > 0 && p && b.filter((x) => x.id === l.id).reduce((a, x) => a + x.qty, 0) >= p.stock) { toast(`Only ${p.stock} in stock`); return b; }
      const q = l.qty + d;
      return q < 1 ? b.filter((_, j) => j !== i) : b.map((x, j) => (j === i ? { ...x, qty: q } : x));
    });
  }, [products]);
  const remove = useCallback((i: number) => setBag((b) => b.filter((_, j) => j !== i)), []);
  const clearBag = useCallback(() => setBag([]), []);

  const saveBookings = useCallback((b: MyBooking[]) => { setBookings(b); store.set("mmaBookings", b); }, []);
  const saveWelcome = useCallback((w: MyWelcome | null) => { setWelcome(w); store.set("mmaWelcome", w); }, []);

  const subtotal = bag.reduce((a, l) => { const p = byId(l.id); return a + (p ? p.price * l.qty : 0); }, 0);
  const bagCount = bag.reduce((a, l) => a + l.qty, 0);

  const myCodes = useMemo(() => {
    const out: Ctx["myCodes"] = [];
    if (welcome && !welcome.used) out.push({ code: welcome.code, value: settings.welcome_value, kind: "welcome" });
    bookings.filter((b) => b.paid && !b.used).forEach((b) => out.push({ code: b.code, value: settings.code_value, kind: "consultation" }));
    return out;
  }, [welcome, bookings, settings]);

  const nextSlot = useMemo(() => {
    if (!slots.loaded) return null;
    const day = bookDays(settings, slots).find((d) => freeHours(settings, slots, d).length);
    return day ? `${ymd(lagos()) === day ? "Today" : dayShort(day)} at ${hr(freeHours(settings, slots, day)[0])}` : "Fully booked";
  }, [slots, settings]);

  const value: Ctx = {
    products, loaded, settings, byId, reloadProducts, bag, bagCount, subtotal, inBag, add, setQty, remove, clearBag,
    sheet, setSheet, product, openProduct, welcomeOpen, setWelcomeOpen, bookings, saveBookings, welcome, saveWelcome, myCodes,
    slots, loadSlots, nextSlot, concern, setConcern,
  };
  return <C.Provider value={value}>{children}</C.Provider>;
}
