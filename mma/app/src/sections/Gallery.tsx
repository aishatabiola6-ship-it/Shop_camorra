import { AnimatePresence, m } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, ShoppingBag, X } from "lucide-react";
import { useApp } from "@/lib/state";
import { money, thumbOf, type Product } from "@/lib/utils";

/* A 3D corridor of framed products. Drag (or scroll, full screen) to walk.
   In full screen, when you stop walking the view turns to face the wall: the nearest product and its
   neighbours swing round to hang flat, side by side, like looking straight at a gallery wall. */
const STEP = 230, START = -380, BEND = 0.00006, NEAR = -260, FOCUS = 300; // FOCUS: how far ahead the shown product stands

export function Gallery() {
  const { products, openProduct, add } = useApp();
  const [focus, setFocus] = useState<string | null>(null);
  const sec = useRef<HTMLElement>(null), stage = useRef<HTMLDivElement>(null), world = useRef<HTMLDivElement>(null);
  const [full, setFull] = useState(false);
  const [count, setCount] = useState("");
  const api = useRef<{ walk: (n: number) => void; size: () => void; wake: () => void; full: boolean; moved: number }>(null!);
  const openRef = useRef(openProduct); openRef.current = openProduct;
  const fullRef = useRef(false);

  useEffect(() => {
    const st = stage.current!, wd = world.current!;
    // how far ahead frames exist: shorter on phones, which have little memory for 3D layers
    let FAR = 3400;
    const still = matchMedia("(prefers-reduced-motion:reduce)").matches;
    const isNew = (p: Product) => /new/i.test(p.badge || "");
    const list = [...products.filter(isNew), ...products.filter((p) => !isNew(p))];
    type It = { el: HTMLButtonElement; img: HTMLImageElement; src: string; loaded: boolean; on?: boolean; id: string };
    let cam = START, target = START, last = NaN, half = 400, running = false, visible = false, idleAt = 0, raf = 0;
    let drag: { x: number; y: number; t: number } | null = null;
    let settled = false, focused: It | null = null, view = 0, row = -1, rowScale = 1.25, gap = 400;
    const mod = (a: number, n: number) => ((a % n) + n) % n;
    const state = { walk: (n: number) => { target += n; idleAt = performance.now(); settled = false; wake(); }, size, wake, get full() { return fullRef.current; }, set full(v: boolean) { fullRef.current = v; }, moved: 0 };
    api.current = state;

    wd.querySelectorAll(".gx-item").forEach((el) => el.remove());
    const items: It[] = list.map((p) => {
      const el = document.createElement("button");
      el.type = "button"; el.className = "gx-item"; el.dataset.id = p.id;
      el.setAttribute("aria-label", `${p.name}, ${money(p.price)}`);
      const tag = p.stock <= 0 ? "Sold out" : isNew(p) ? "New" : "";
      el.innerHTML = `<span class="gx-frame"><img alt="" draggable="false"></span>${tag ? `<span class="gx-tag">${tag}</span>` : ""}<span class="gx-cap"><b></b><small>${money(p.price)}</small></span>`;
      el.querySelector("b")!.textContent = p.name;
      wd.appendChild(el);
      const img = el.querySelector("img")!;
      return { el, img, src: thumbOf(p), loaded: false, id: p.id };
    });
    const len = Math.max(items.length * STEP, 3400 + 600);
    // a frame gets its photo only when it comes within view distance
    function load(it: It) {
      if (it.loaded) return; it.loaded = true;
      it.img.src = it.src;
      it.img.decode?.().then(() => { last = NaN; }, () => {});
    }
    setCount(items.length ? `1 / ${items.length}` : "");

    function size() {
      const w = st.clientWidth, phone = w < 600;
      const fw = Math.round(Math.min(230, Math.max(118, w * (phone ? 0.34 : 0.17))));
      FAR = phone ? 2300 : 3400;
      // the wall view: how big the middle product hangs and how far apart its neighbours are
      rowScale = phone ? Math.min(1.6, (w * 0.5) / fw) : Math.min(1.35, (st.clientHeight * 0.42) / (fw * 1.25));
      gap = phone ? w * 0.64 : fw * rowScale * 1.6;
      half = Math.round(Math.min(480, Math.max(150, w * (phone ? 0.44 : 0.33))));
      st.style.perspective = (phone ? 520 : 700) + "px";
      st.style.setProperty("--fw", fw + "px");
      last = NaN;
    }
    let lastCount = "";
    function render() {
      // view: 0 = walking the corridor, 1 = facing the wall. Keep drawing while it is turning.
      let easing = false;
      const goal = focused ? 1 : 0;
      if (Math.abs(view - goal) > 0.002) { view += (goal - view) * 0.09; easing = true; } else view = goal;
      if (focused) row = items.indexOf(focused); else if (!view) row = -1;
      if (!easing && Math.abs(cam - last) < 0.05) return;
      last = cam;
      const e = view * view * (3 - 2 * view), n = items.length;
      items.forEach((it, i) => {
        const d = mod(i * STEP - cam - NEAR, len) + NEAR;
        // frames out of range are taken out of the page entirely, so they use no memory
        if (d > FAR) { if (it.on) { it.el.style.display = "none"; it.on = false; } return; }
        load(it);
        const side = i % 2 ? 1 : -1, bend = d > 0 ? BEND * d * d : 0, turn = (Math.atan(2 * BEND * Math.max(d, 0)) * 180) / Math.PI;
        const face = 22 + 46 * Math.min(1, Math.max(0, (d - 120) / 1100)); // 68° far away → 22° up close
        let x = side * half + bend, z = -d, ry = -side * face - turn, sc = 1;
        let fade = Math.min(1, (d - NEAR) / 220, (FAR - d) / 1300);
        if (row >= 0 && e > 0) {
          let k = mod(i - row, n); if (k > n / 2) k -= n; // place in the row: 0 = middle, -1 left, +1 right
          if (Math.abs(k) <= 2) {
            x += (k * gap - x) * e; z += (0 - z) * e; ry *= 1 - e; sc += (rowScale * (k ? 0.92 : 1) - 1) * e;
            fade += (1 - fade) * e;
          } else fade *= 1 - e;
        }
        it.el.style.transform = `translate3d(${x.toFixed(1)}px,0,${z.toFixed(1)}px) rotateY(${ry.toFixed(2)}deg) scale(${sc.toFixed(3)})`;
        it.el.style.opacity = Math.max(0, fade).toFixed(3);
        if (!it.on) { it.el.style.display = "flex"; it.on = true; }
      });
      if (items.length) {
        const c = `${(Math.floor(mod(cam - START, len) / STEP) % items.length) + 1} / ${items.length}`;
        if (c !== lastCount) { lastCount = c; setCount(c); }
      }
    }
    // which frame stands nearest the viewing spot
    function nearest() {
      let best: It | null = null, bd = Infinity;
      items.forEach((it, i) => { const d = mod(i * STEP - cam - NEAR, len) + NEAR, x = Math.abs(d - FOCUS); if (x < bd) { bd = x; best = it; } });
      return best as It | null;
    }
    function setFocused(it: It | null) {
      if (focused === it) return;
      focused?.el.classList.remove("gx-focus"); it?.el.classList.add("gx-focus");
      focused = it; setFocus(it ? it.id : null);
    }
    function tick() {
      if (!(visible || state.full)) { running = false; return; }
      const now = performance.now();
      if (!state.full && !drag && !still && now - idleAt > 2500) target += 0.8;
      // full screen: once you stop, glide to stand in front of the nearest product and show it
      if (state.full && !drag && !settled && now - idleAt > 180) {
        target = Math.round((target + FOCUS) / STEP) * STEP - FOCUS; settled = true;
      }
      cam += (target - cam) * 0.075;
      if (state.full && settled && Math.abs(target - cam) < 6) setFocused(nearest());
      else if (Math.abs(target - cam) > 60 || !state.full) setFocused(null);
      render();
      raf = requestAnimationFrame(tick);
    }
    function wake() { if (!running) { running = true; raf = requestAnimationFrame(tick); } }

    const down = (e: PointerEvent) => { if (e.button || (e.target as Element).closest(".gx-hud button")) return; drag = { x: e.clientX, y: e.clientY, t: target }; state.moved = 0; settled = false; st.classList.add("drag"); };
    const move = (e: PointerEvent) => {
      if (!drag) return;
      const dx = drag.x - e.clientX, dy = drag.y - e.clientY;
      state.moved = Math.max(state.moved, Math.abs(dx), Math.abs(dy));
      target = drag.t + (dx + (state.full ? dy : 0)) * 3.2; idleAt = performance.now(); settled = false; wake();
    };
    const up = () => { if (drag) idleAt = performance.now(); drag = null; st.classList.remove("drag"); };
    const wheel = (e: WheelEvent) => { if (!state.full) return; e.preventDefault(); state.walk((e.deltaY + e.deltaX) * (e.deltaMode ? 30 : 1.1)); };
    const click = (e: MouseEvent) => {
      const it = (e.target as Element).closest<HTMLElement>(".gx-item"); if (!it) return;
      if (state.moved > 8) { state.moved = 0; return; }
      const i = items.findIndex((x) => x.el === it);
      if (focused && view > 0.5 && i !== row) { let k = mod(i - row, items.length); if (k > items.length / 2) k -= items.length; state.walk(k * STEP); return; }
      openRef.current(it.dataset.id!);
    };
    st.addEventListener("pointerdown", down); addEventListener("pointermove", move); addEventListener("pointerup", up); addEventListener("pointercancel", up);
    st.addEventListener("wheel", wheel, { passive: false }); wd.addEventListener("click", click); addEventListener("resize", size);
    const io = new IntersectionObserver((es) => { visible = es[0].isIntersecting; if (visible) wake(); });
    io.observe(st);
    size(); wake();
    return () => {
      cancelAnimationFrame(raf); io.disconnect();
      st.removeEventListener("pointerdown", down); removeEventListener("pointermove", move); removeEventListener("pointerup", up); removeEventListener("pointercancel", up);
      st.removeEventListener("wheel", wheel); wd.removeEventListener("click", click); removeEventListener("resize", size);
    };
  }, [products]);

  // full-screen mode, linked to #gallery so the back button leaves it
  useEffect(() => {
    api.current && (api.current.full = full);
    document.documentElement.classList.toggle("gx-lock", full);
    api.current?.size(); api.current?.wake();
  }, [full]);
  useEffect(() => {
    const pop = () => setFull(location.hash === "#gallery");
    const linkClick = (e: MouseEvent) => { const a = (e.target as Element).closest('a[href="#gallery"]'); if (a) { e.preventDefault(); enter(); } };
    addEventListener("popstate", pop); document.addEventListener("click", linkClick);
    // a link ending in #gallery scrolls to it; full screen opens only when someone taps "Enter the gallery"
    if (location.hash === "#gallery") { history.replaceState(null, "", location.pathname + location.search); setTimeout(() => sec.current?.scrollIntoView(), 300); }
    return () => { removeEventListener("popstate", pop); document.removeEventListener("click", linkClick); };
  }, []);
  useEffect(() => {
    if (!full) return;
    const k = (e: KeyboardEvent) => {
      if (document.querySelector("[role=dialog]")) return;
      if (e.key === "Escape") { e.stopPropagation(); leave(); }
      else if (/^(ArrowUp|ArrowRight|w|d)$/.test(e.key)) { e.preventDefault(); api.current.walk(STEP); }
      else if (/^(ArrowDown|ArrowLeft|s|a)$/.test(e.key)) { e.preventDefault(); api.current.walk(-STEP); }
    };
    addEventListener("keydown", k, true); return () => removeEventListener("keydown", k, true);
  }, [full]);
  // entering glides you a few steps into the corridor
  function enter() { if (location.hash !== "#gallery") history.pushState({ gx: 1 }, "", "#gallery"); setFull(true); setTimeout(() => api.current?.walk(STEP * 2), 120); }
  function leave() { if (history.state?.gx) history.back(); else { history.replaceState(null, "", location.pathname + location.search); setFull(false); } }

  const btn = "pointer-events-auto grid size-12 place-items-center rounded-full border border-moss/30 bg-paper/85 text-moss backdrop-blur transition hover:bg-moss hover:text-white";
  return (
    <section ref={sec} id="gallery" aria-label="New arrivals gallery" className={"gx py-6 " + (full ? "full" : "")}>
      <div ref={stage} className="gx-stage">
        <div ref={world} className="gx-world" />
        <div className="gx-hud pointer-events-none absolute inset-0">
          <div className="absolute left-[clamp(14px,3vw,36px)] top-[18px] flex gap-2.5 sm:top-1/2 sm:-translate-y-1/2 sm:flex-col">
            <button type="button" className={btn} onClick={() => api.current.walk(full ? -STEP : -STEP * 2)} aria-label="Walk back"><ArrowLeft className="size-5" /></button>
            <button type="button" className={btn} onClick={() => api.current.walk(full ? STEP : STEP * 2)} aria-label="Walk forward"><ArrowRight className="size-5" /></button>
          </div>
          {full && <button type="button" autoFocus className={btn + " absolute right-4 top-[max(16px,env(safe-area-inset-top))]"} onClick={leave} aria-label="Leave the gallery"><X className="size-5" /></button>}
          <div className={"absolute bottom-[clamp(14px,3vh,30px)] left-[clamp(16px,4vw,48px)] transition-opacity " + (full && focus ? "opacity-0" : "")}>
            <small className="block text-[0.7rem] font-semibold uppercase tracking-[0.26em] text-muted">Things you're walking past</small>
            <h2 className="font-serif text-[clamp(2.6rem,8vw,5.6rem)] italic leading-[.95] text-moss">New arrivals</h2>
          </div>
          <div className={"absolute right-[clamp(16px,4vw,48px)] grid justify-items-end gap-2.5 text-right text-[0.72rem] font-semibold uppercase tracking-[0.14em] text-muted sm:bottom-[clamp(18px,3.4vh,34px)] sm:top-auto " + (full ? "top-[76px]" : "top-[18px]")}>
            <p className="hidden sm:block">{full ? <>Scroll down or swipe up to walk in.<br />Stop to face the wall.</> : <>Drag to walk.<br />Tap a product to shop it.</>}</p>
            {!full && <button type="button" onClick={enter} className="pointer-events-auto rounded-full bg-moss px-6 py-3.5 text-[0.74rem] font-bold uppercase tracking-[0.14em] text-white transition hover:bg-ink">Enter the gallery</button>}
            <span>{count}</span>
          </div>
        </div>
        <AnimatePresence>
          {full && focus && <Placard key={focus} p={products.find((x) => x.id === focus)} onDetails={(id) => openProduct(id)} onAdd={(id) => add(id)} />}
        </AnimatePresence>
      </div>
    </section>
  );
}

/** The card that presents the product you're standing in front of. */
function Placard({ p, onDetails, onAdd }: { p?: Product; onDetails: (id: string) => void; onAdd: (id: string) => void }) {
  if (!p) return null;
  const out = p.stock <= 0, opts = !!p.options?.length;
  return (
    <m.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 16, transition: { duration: 0.15 } }} transition={{ duration: 0.35, ease: [0.2, 0.8, 0.2, 1] }}
      className="absolute inset-x-3 bottom-[max(12px,env(safe-area-inset-bottom))] z-10 mx-auto flex max-w-[460px] items-center gap-3 rounded-[24px] bg-paper/95 p-3 shadow-[0_24px_60px_-20px_rgba(31,43,37,.55)] ring-1 ring-line backdrop-blur sm:bottom-6 sm:gap-4 sm:p-4"
      data-testid="gx-placard" role="status" aria-live="polite">
      <button type="button" onClick={() => onDetails(p.id)} className="shrink-0 overflow-hidden rounded-2xl bg-[#f3ece2]" aria-label={`See ${p.name}`}>
        <img src={thumbOf(p)} alt="" className="size-20 object-cover sm:size-24" />
      </button>
      <div className="min-w-0 flex-1">
        <small className="block truncate text-[0.65rem] font-bold uppercase tracking-[0.16em] text-clay">{[p.brand, p.cat].filter(Boolean).join(" · ")}</small>
        <b className="mt-0.5 line-clamp-2 font-serif text-lg font-normal leading-tight">{p.name}</b>
        <div className="mt-1 flex items-center gap-2"><span className="font-serif text-lg">{money(p.price)}</span>{p.size && <small className="text-xs text-muted">· {p.size}</small>}</div>
        <div className="mt-2 flex gap-2">
          <button type="button" disabled={out} onClick={() => (opts ? onDetails(p.id) : onAdd(p.id))}
            className="inline-flex h-9 items-center gap-1.5 rounded-full bg-ink px-4 text-xs font-semibold text-cream transition hover:bg-clay disabled:opacity-50">
            <ShoppingBag className="size-3.5" /> {out ? "Sold out" : opts ? "Choose option" : "Add to bag"}
          </button>
          <button type="button" onClick={() => onDetails(p.id)} className="h-9 rounded-full border border-ink/15 px-4 text-xs font-semibold transition hover:bg-ink hover:text-cream">Details</button>
        </div>
      </div>
    </m.div>
  );
}
