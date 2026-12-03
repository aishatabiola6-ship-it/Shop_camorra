// Mma Skin Studio: confirm a Flutterwave payment and mark the booking or order as paid.
//   {tx_ref, transaction_id} -> asks Flutterwave whether that transaction really succeeded for the right amount
// Secret (Supabase > Edge Functions > Secrets): FLW_SECRET_KEY. Never put the secret key in the website.

const SB = Deno.env.get("SUPABASE_URL")!;
const SERVICE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const FLW = Deno.env.get("FLW_SECRET_KEY");

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const reply = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (!FLW) return reply({ error: "not_configured" }, 503);
  let body: { tx_ref?: string; transaction_id?: string | number };
  try { body = await req.json(); } catch { return reply({ error: "bad_input" }, 400); }
  const ref = String(body.tx_ref ?? ""), id = String(body.transaction_id ?? "");
  if (!/^MMA[BO]-[\w-]+$/.test(ref) || !/^\d+$/.test(id)) return reply({ error: "bad_input" }, 400);

  const v = await fetch(`https://api.flutterwave.com/v3/transactions/${id}/verify`, { headers: { Authorization: `Bearer ${FLW}` } });
  const t = await v.json().catch(() => ({}));
  const d = t?.data;
  if (!v.ok || t?.status !== "success" || d?.status !== "successful" || d?.tx_ref !== ref) return reply({ error: "not_paid" }, 402);

  const r = await fetch(`${SB}/rest/v1/rpc/mma_mark_paid`, {
    method: "POST",
    headers: { apikey: SERVICE, Authorization: `Bearer ${SERVICE}`, "Content-Type": "application/json" },
    body: JSON.stringify({ p_ref: ref, p_amount: d.amount, p_currency: d.currency }),
  });
  const res = await r.json().catch(() => ({}));
  if (!r.ok) return reply({ error: String(res?.message ?? "db_error").match(/short_payment|bad_currency|unknown_ref/)?.[0] ?? "db_error" }, 400);
  return reply({ ok: true, ...res });
});
