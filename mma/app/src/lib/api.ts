import { SUPA, STUDIO } from "./config";

/* A tiny client for the database's REST API (much lighter than the full Supabase library). */
type Res<T> = { data: T | null; error: { message: string } | null };
const H = { apikey: SUPA.key, Authorization: `Bearer ${SUPA.key}`, "Content-Type": "application/json" };
async function call<T>(path: string, init?: RequestInit): Promise<Res<T>> {
  try {
    const r = await fetch(`${SUPA.url}/rest/v1/${path}`, { ...init, headers: H });
    const j = await r.json().catch(() => null);
    if (!r.ok) return { data: null, error: { message: String(j?.message ?? "error " + r.status) } };
    return { data: j as T, error: null };
  } catch {
    return { data: null, error: { message: "offline" } };
  }
}
export const sb = {
  /** e.g. sb.get("mma_products?select=*&order=sort") */
  get: <T = unknown>(path: string) => call<T>(path),
  rpc: <T = unknown>(name: string, args: Record<string, unknown>) => call<T>(`rpc/${name}`, { method: "POST", body: JSON.stringify(args) }),
};

/** Calls one of the site's edge functions. Returns the JSON body; non-2xx answers come back as {error}. */
export async function fn<T = Record<string, unknown>>(name: string, body: unknown): Promise<T & { error?: string }> {
  try {
    const r = await fetch(`${SUPA.url}/functions/v1/${name}`, {
      method: "POST",
      headers: { apikey: SUPA.key, Authorization: `Bearer ${SUPA.key}`, "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok && !j.error) return { error: "server" } as T & { error: string };
    return j;
  } catch {
    return { error: "offline" } as T & { error: string };
  }
}

export type Settings = {
  fee: number; code_value: number; welcome_value: number; first_hour: number; last_hour: number;
  open_days: number[]; days_ahead: number; pay_live: boolean; flw_public_key: string | null;
};
export const DEFAULT_SETTINGS: Settings = {
  fee: 30000, code_value: 10000, welcome_value: 5000, first_hour: 9, last_hour: 16,
  open_days: [1, 2, 3, 4, 5, 6], days_ahead: 45, pay_live: false, flw_public_key: null,
};

/* ===== Flutterwave ===== */
type FlwResponse = { status?: string; transaction_id?: number | string; tx_ref?: string };
declare global {
  interface Window {
    FlutterwaveCheckout?: (o: Record<string, unknown>) => { close?: () => void } | void;
  }
}
let flwLoading: Promise<void> | null = null;
function loadFlw() {
  if (window.FlutterwaveCheckout) return Promise.resolve();
  flwLoading ??= new Promise<void>((ok, bad) => {
    const s = document.createElement("script");
    s.src = "https://checkout.flutterwave.com/v3.js";
    s.onload = () => ok();
    s.onerror = () => { flwLoading = null; bad(new Error("flw_load")); };
    document.head.appendChild(s);
  });
  return flwLoading;
}

export type PayResult = { ok: true } | { ok: false; reason: "closed" | "failed" | "not_set_up" | "offline"; detail?: string };

/** Opens Flutterwave, then asks our server to confirm the payment with Flutterwave before anything counts as paid. */
export async function payWithFlutterwave(o: {
  publicKey: string | null; txRef: string; amount: number; title: string; description: string;
  customer: { name: string; email: string; phone: string };
}): Promise<PayResult> {
  if (!o.publicKey) return { ok: false, reason: "not_set_up" };
  try { await loadFlw(); } catch { return { ok: false, reason: "offline" }; }
  return new Promise<PayResult>((resolve) => {
    let done = false;
    const modal = window.FlutterwaveCheckout!({
      public_key: o.publicKey,
      tx_ref: o.txRef,
      amount: o.amount,
      currency: "NGN",
      payment_options: "card, banktransfer, ussd",
      customer: { email: o.customer.email, phone_number: o.customer.phone, name: o.customer.name },
      customizations: { title: STUDIO.name, description: o.description, logo: new URL("img/p/lifestyle-foam.jpg", location.href).href },
      callback: async (res: FlwResponse) => {
        done = true;
        try { (modal as { close?: () => void })?.close?.(); } catch { /* already closed */ }
        if (!res?.transaction_id || (res.status !== "successful" && res.status !== "completed")) { resolve({ ok: false, reason: "failed" }); return; }
        const v = await fn("mma-pay", { tx_ref: o.txRef, transaction_id: res.transaction_id });
        resolve(v.error ? { ok: false, reason: v.error === "offline" ? "offline" : "failed", detail: v.error } : { ok: true });
      },
      onclose: () => { if (!done) resolve({ ok: false, reason: "closed" }); },
    });
  });
}
