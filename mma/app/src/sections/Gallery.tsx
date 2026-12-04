import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, X } from "lucide-react";
import { useApp } from "@/lib/state";
import { money, thumbOf, type Product } from "@/lib/utils";

/* A 3D corridor of framed products. Drag (or scroll, full screen) to walk; tap a frame to shop it. */
const STEP = 230, START = -380, BEND = 0.00006, NEAR = -260, FAR = 3400;

export function Gallery() {
  const { products, openProduct } = useApp();
  const sec = useRef<HTMLElement>(null), stage = useRef<HTMLDivElement>(null), world = useRef<HTMLDivElement>(null), floor = useRef<HTMLDivElement>(null);
  const [full, setFull] = useState(false);
  const [count, setCount] = useState("");
  const api = useRef<{ walk: (n: number) => void; size: () => void; wake: () => void; full: boolean; moved: number; loadAll: () => void }>(null!);
  const openRef = useRef(openProduct); openRef.current = openProduct;
  const fullRef = useRef(false);

  useEffect(() => {
    const st = stage.current!, wd = world.current!, fl = floor.current!;
    const still = matchMedia("(prefers-reduced-motion:reduce)").matches;
    const isNew = (p: Product) => /new/i.test(p.badge || "");
    const list = [...products.filter(isNew), ...products.filter((p) => !isNew(p))];
    type It = { el: HTMLButtonElement; img: HTMLImageElement; src: string; loaded: boolean; on?: boolean };
    let cam = START, target = START, last = NaN, half = 400, running = false, visible = false, idleAt = 0, raf = 0;
    let drag: { x: number; y: number; t: number } | null = null;
    const mod = (a: number, n: number) => ((a % n) + n) % n;
    const state = { walk: (n: number) => { target += n; idleAt = performance.now(); wake(); }, size, wake, get full() { return fullRef.current; }, set full(v: boolean) { fullRef.current = v; }, moved: 0, loadAll };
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
      return { el, img, src: thumbOf(p), loaded: false };
    });
    const len = Math.max(items.length * STEP, FAR + 600);
    // decode each photo before it goes into its frame, then redraw the frame: 3D layers don't always repaint when a photo arrives late
    function load(it: It) {
      if (it.loaded) return; it.loaded = true;
      const pre = new Image(); pre.src = it.src;
      pre.decode().catch(() => {}).finally(() => {
        it.img.src = it.src;
        it.el.style.willChange = "auto";
        requestAnimationFrame(() => requestAnimationFrame(() => { it.el.style.willChange = ""; last = NaN; }));
      });
    }
    function loadAll() { items.forEach(load); }
    setCount(items.length ? `1 / ${items.length}` : "");

    function size() {
      const w = st.clientWidth, phone = w < 600;
      const fw = Math.round(Math.min(230, Math.max(118, w * (phone ? 0.34 : 0.17))));
      half = Math.round(Math.min(480, Math.max(150, w * (phone ? 0.44 : 0.33))));
      st.style.perspective = (phone ? 520 : 700) + "px";
      st.style.setProperty("--fw", fw + "px");
      fl.style.transform = `translate3d(0,${Math.round(fw * 0.95)}px,600px) rotateX(-90deg)`;
      last = NaN;
    }
    let lastCount = "";
    function render() {
      if (Math.abs(cam - last) < 0.05) return;
      last = cam;
      items.forEach((it, i) => {
        const d = mod(i * STEP - cam - NEAR, len) + NEAR;
        if (d > FAR) { if (it.on) { it.el.style.visibility = "hidden"; it.on = false; } return; }
        if (!it.loaded && d < FAR) load(it);
        const side = i % 2 ? 1 : -1, bend = d > 0 ? BEND * d * d : 0, turn = (Math.atan(2 * BEND * Math.max(d, 0)) * 180) / Math.PI;
        const face = 22 + 46 * Math.min(1, Math.max(0, (d - 120) / 1100)); // 68° far away → 22° up close
        const fade = Math.min(1, (d - NEAR) / 220, (FAR - d) / 1300);
        it.el.style.transform = `translate3d(${(side * half + bend).toFixed(1)}px,0,${(-d).toFixed(1)}px) rotateY(${(-side * face - turn).toFixed(2)}deg)`;
        it.el.style.opacity = Math.max(0, fade).toFixed(3);
        if (!it.on) { it.el.style.visibility = "visible"; it.on = true; }
      });
      fl.style.backgroundPosition = `0 0, 0 ${(-cam).toFixed(1)}px`;
      if (items.length) {
        const c = `${(Math.floor(mod(cam - START, len) / STEP) % items.length) + 1} / ${items.length}`;
        if (c !== lastCount) { lastCount = c; setCount(c); }
      }
    }
    function tick() {
      if (!(visible || state.full)) { running = false; return; }
      if (!state.full && !drag && !still && performance.now() - idleAt > 2500) target += 0.8;
      cam += (target - cam) * 0.075;
      render();
      raf = requestAnimationFrame(tick);
    }
    function wake() { if (!running) { running = true; raf = requestAnimationFrame(tick); } }

    const down = (e: PointerEvent) => { if (e.button || (e.target as Element).closest(".gx-hud button")) return; drag = { x: e.clientX, y: e.clientY, t: target }; state.moved = 0; st.classList.add("drag"); };
    const move = (e: PointerEvent) => {
      if (!drag) return;
      const dx = drag.x - e.clientX, dy = drag.y - e.clientY;
      state.moved = Math.max(state.moved, Math.abs(dx), Math.abs(dy));
      target = drag.t + (dx + (state.full ? dy : 0)) * 3.2; idleAt = performance.now(); wake();
    };
    const up = () => { drag = null; st.classList.remove("drag"); };
    const wheel = (e: WheelEvent) => { if (!state.full) return; e.preventDefault(); state.walk((e.deltaY + e.deltaX) * (e.deltaMode ? 30 : 1.1)); };
    const click = (e: MouseEvent) => {
      const it = (e.target as Element).closest<HTMLElement>(".gx-item"); if (!it) return;
      if (state.moved > 8) { state.moved = 0; return; }
      openRef.current(it.dataset.id!);
    };
    st.addEventListener("pointerdown", down); addEventListener("pointermove", move); addEventListener("pointerup", up); addEventListener("pointercancel", up);
    st.addEventListener("wheel", wheel, { passive: false }); wd.addEventListener("click", click); addEventListener("resize", size);
    const io = new IntersectionObserver((es) => { visible = es[0].isIntersecting; if (visible) wake(); });
    io.observe(st);
    const near = new IntersectionObserver((es) => { if (es[0].isIntersecting) { loadAll(); near.disconnect(); } }, { rootMargin: "800px 0px" });
    near.observe(st);
    size(); wake();
    return () => {
      cancelAnimationFrame(raf); io.disconnect(); near.disconnect();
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
    if (location.hash === "#gallery") setFull(true);
    return () => { removeEventListener("popstate", pop); document.removeEventListener("click", linkClick); };
  }, []);
  useEffect(() => {
    if (!full) return;
    const k = (e: KeyboardEvent) => {
      if (document.querySelector("[role=dialog]")) return;
      if (e.key === "Escape") { e.stopPropagation(); leave(); }
      else if (/^(ArrowUp|ArrowRight|w|d)$/.test(e.key)) { e.preventDefault(); api.current.walk(STEP * 2); }
      else if (/^(ArrowDown|ArrowLeft|s|a)$/.test(e.key)) { e.preventDefault(); api.current.walk(-STEP * 2); }
    };
    addEventListener("keydown", k, true); return () => removeEventListener("keydown", k, true);
  }, [full]);
  // entering glides you a few steps into the corridor
  function enter() { if (location.hash !== "#gallery") history.pushState({ gx: 1 }, "", "#gallery"); setFull(true); setTimeout(() => api.current?.walk(STEP * 2.5), 120); }
  function leave() { if (history.state?.gx) history.back(); else { history.replaceState(null, "", location.pathname + location.search); setFull(false); } }

  const btn = "pointer-events-auto grid size-12 place-items-center rounded-full border border-moss/30 bg-paper/85 text-moss backdrop-blur transition hover:bg-moss hover:text-white";
  return (
    <section ref={sec} id="gallery" aria-label="New arrivals gallery" className={"gx py-6 " + (full ? "full" : "")}>
      <div ref={stage} className="gx-stage">
        <div ref={world} className="gx-world"><div ref={floor} className="gx-floor" /></div>
        <div className="gx-hud pointer-events-none absolute inset-0">
          <div className="absolute left-[clamp(14px,3vw,36px)] top-[18px] flex gap-2.5 sm:top-1/2 sm:-translate-y-1/2 sm:flex-col">
            <button type="button" className={btn} onClick={() => api.current.walk(-STEP * 2)} aria-label="Walk back"><ArrowLeft className="size-5" /></button>
            <button type="button" className={btn} onClick={() => api.current.walk(STEP * 2)} aria-label="Walk forward"><ArrowRight className="size-5" /></button>
          </div>
          {full && <button type="button" autoFocus className={btn + " absolute right-4 top-[max(16px,env(safe-area-inset-top))]"} onClick={leave} aria-label="Leave the gallery"><X className="size-5" /></button>}
          <div className="absolute bottom-[clamp(14px,3vh,30px)] left-[clamp(16px,4vw,48px)]">
            <small className="block text-[0.7rem] font-semibold uppercase tracking-[0.26em] text-muted">Things you're walking past</small>
            <h2 className="font-serif text-[clamp(2.6rem,8vw,5.6rem)] italic leading-[.95] text-moss">New arrivals</h2>
          </div>
          <div className={"absolute right-[clamp(16px,4vw,48px)] grid justify-items-end gap-2.5 text-right text-[0.72rem] font-semibold uppercase tracking-[0.14em] text-muted sm:bottom-[clamp(18px,3.4vh,34px)] sm:top-auto " + (full ? "top-[76px]" : "top-[18px]")}>
            <p className="hidden sm:block">{full ? "Scroll down or swipe up to walk in." : "Drag to walk."}<br />Tap a product to shop it.</p>
            {!full && <button type="button" onClick={enter} className="pointer-events-auto rounded-full bg-moss px-6 py-3.5 text-[0.74rem] font-bold uppercase tracking-[0.14em] text-white transition hover:bg-ink">Enter the gallery</button>}
            <span>{count}</span>
          </div>
        </div>
      </div>
    </section>
  );
}
