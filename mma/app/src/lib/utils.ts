import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { STUDIO } from "./config";

export const cn = (...c: ClassValue[]) => twMerge(clsx(c));
export const money = (n: number | null | undefined) => "₦" + Number(n || 0).toLocaleString("en-NG");

export const store = {
  get<T>(k: string, d: T): T {
    try { const v = localStorage.getItem(k); return v ? (JSON.parse(v) as T) : d; } catch { return d; }
  },
  set(k: string, v: unknown) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode */ } },
};

export const waLink = (t: string) => `https://wa.me/${STUDIO.whatsapp}?text=${encodeURIComponent(t)}`;
export function openWA(t: string) {
  if (/Instagram|FBAN|FBAV|TikTok|musical_ly|Bytedance|Snapchat/i.test(navigator.userAgent)) { location.href = waLink(t); return; }
  const a = document.createElement("a");
  a.href = waLink(t); a.target = "_blank"; a.rel = "noopener";
  document.body.appendChild(a); a.click(); a.remove();
}

/* Lagos time (UTC+1 all year): shift the clock and read the UTC fields */
export const lagos = () => new Date(Date.now() + 3600e3);
export const ymd = (d: Date) => d.toISOString().slice(0, 10);
export const fromYmd = (s: string) => new Date(s + "T00:00:00Z");
export const hr = (h: number) => (h % 12 || 12) + (h < 12 ? "am" : "pm");
export const dayLong = (s: string) => fromYmd(s).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
export const dayShort = (s: string) => fromYmd(s).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });

export type Product = {
  id: string; name: string; brand?: string | null; cat: string; concerns?: string[] | null; price: number; size?: string | null;
  badge?: string | null; options?: string[] | null; imgs?: string[] | null; description?: string | null; how_to?: string | null;
  stock: number; art?: { tone?: string; shape?: string } | null; sort?: number;
};

/* Placeholder drawing, used until a product has a photo */
function artSvg(p: Product) {
  const a = p.art || {}, t = a.tone || "#c9a98a", shape = a.shape || "bottle";
  const label = (p.name || "").replace(/[&<>"']/g, "").split(" ").slice(0, 3).join(" ");
  const L = (x: number, y: number, w: number) => `<rect x="${x}" y="${y}" width="${w}" height="70" rx="6" fill="#fffaf2" opacity=".95"/><text x="${x + w / 2}" y="${y + 28}" font-family="Georgia,serif" font-size="17" text-anchor="middle" fill="#1f2b25">MMA</text><text x="${x + w / 2}" y="${y + 52}" font-family="Arial,sans-serif" font-size="11" text-anchor="middle" fill="#6c7066">${label}</text>`;
  const shapes: Record<string, string> = {
    pump: `<rect x="186" y="70" width="28" height="40" fill="#2a2a2a"/><rect x="160" y="62" width="60" height="16" rx="6" fill="#2a2a2a"/><rect x="140" y="110" width="120" height="250" rx="26" fill="${t}"/>${L(150, 200, 100)}`,
    dropper: `<ellipse cx="200" cy="120" rx="20" ry="30" fill="#2a2a2a"/><rect x="178" y="140" width="44" height="40" rx="6" fill="#c9a24a"/><rect x="150" y="180" width="100" height="180" rx="22" fill="${t}"/>${L(158, 240, 84)}`,
    tube: `<path d="M150 80 h100 l-12 220 h-76 z" fill="${t}"/><rect x="170" y="300" width="60" height="60" rx="8" fill="#2a2a2a"/>${L(160, 150, 80)}`,
    jar: `<rect x="120" y="190" width="160" height="40" rx="10" fill="#2a2a2a"/><rect x="112" y="226" width="176" height="134" rx="30" fill="${t}"/>${L(140, 256, 120)}`,
    bottle: `<rect x="182" y="70" width="36" height="50" rx="6" fill="#2a2a2a"/><rect x="146" y="118" width="108" height="242" rx="18" fill="${t}"/>${L(154, 210, 92)}`,
    box: `<rect x="96" y="150" width="208" height="210" rx="14" fill="${t}"/><rect x="190" y="150" width="20" height="210" fill="#fffaf2" opacity=".8"/>${L(110, 240, 70)}`,
  };
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 440"><ellipse cx="200" cy="372" rx="110" ry="14" fill="#000" opacity=".08"/>${shapes[shape] || shapes.bottle}</svg>`;
  return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
}
export const hasPhoto = (p: Product) => !!(p.imgs && p.imgs.length);
export const imgOf = (p: Product, i = 0) =>
  hasPhoto(p) ? (/^https?:/.test(p.imgs![i]) ? p.imgs![i] : "img/" + p.imgs![i]) : artSvg(p);

/** A small copy (480px WebP, made by scripts/thumbs.py) for cards and the gallery; falls back to the full photo. */
export const thumbOf = (p: Product, i = 0) => {
  const src = hasPhoto(p) ? p.imgs![i] : "";
  return /^p\/[\w-]+\.jpg$/.test(src) ? "img/t/" + src.slice(2, -4) + ".webp" : imgOf(p, i);
};
export const thumb = (name: string) => `img/t/${name}.webp`;

export const errKey = (e: unknown, keys: string[]) => {
  const m = String((e as { message?: string })?.message ?? e ?? "");
  return keys.find((k) => m.includes(k)) ?? null;
};
