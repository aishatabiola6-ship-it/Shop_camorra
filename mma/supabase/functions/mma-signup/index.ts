// Mma Skin Studio: welcome sign-up.
//   {action:"start",  email, name}  -> emails a 6-digit code
//   {action:"verify", email, otp}   -> checks it, returns the GLOW-… welcome code and emails a welcome message
// Emails go through Brevo. Secrets (Supabase > Edge Functions > Secrets): BREVO_API_KEY, BREVO_SENDER (a sender email verified in Brevo).
// Until BREVO_API_KEY is set, "start" returns the code in the response (demo_code) so the flow can still be tried.

const SB = Deno.env.get("SUPABASE_URL")!;
const SERVICE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const BREVO = Deno.env.get("BREVO_API_KEY");
const SENDER = Deno.env.get("BREVO_SENDER");
const SITE = Deno.env.get("MMA_SITE_URL") ?? "";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const reply = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

async function rpc(fn: string, args: Record<string, unknown>) {
  const r = await fetch(`${SB}/rest/v1/rpc/${fn}`, {
    method: "POST",
    headers: { apikey: SERVICE, Authorization: `Bearer ${SERVICE}`, "Content-Type": "application/json" },
    body: JSON.stringify(args),
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error((data as { message?: string }).message ?? "db_error");
  return data;
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));
const naira = (n: number) => "₦" + n.toLocaleString("en-NG");

function shell(title: string, inner: string) {
  return `<!doctype html><html><body style="margin:0;background:#f6efe6;font-family:Helvetica,Arial,sans-serif;color:#1f2b25">
  <table width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:32px 16px">
  <table width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;background:#fffaf3;border-radius:20px;overflow:hidden">
  <tr><td style="background:#1f2b25;padding:22px 28px;color:#f3ebe0;font-size:20px;font-family:Georgia,serif">Mma<span style="color:#d9895f">.</span> <span style="font-size:11px;letter-spacing:3px;font-family:Helvetica,Arial,sans-serif">SKIN STUDIO</span></td></tr>
  <tr><td style="padding:30px 28px 34px"><h1 style="font-family:Georgia,serif;font-weight:normal;font-size:26px;margin:0 0 14px">${title}</h1>${inner}</td></tr>
  </table><p style="font-size:12px;color:#8a8278;margin-top:18px">Mma Skin Studio · Lagos Island & Ikeja</p></td></tr></table></body></html>`;
}

async function send(to: string, subject: string, html: string) {
  const r = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    headers: { "api-key": BREVO!, "Content-Type": "application/json", accept: "application/json" },
    body: JSON.stringify({ sender: { name: "Mma Skin Studio", email: SENDER }, to: [{ email: to }], subject, htmlContent: html }),
  });
  if (!r.ok) throw new Error("email_failed");
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return reply({ error: "method" }, 405);
  let body: { action?: string; email?: string; name?: string; otp?: string };
  try { body = await req.json(); } catch { return reply({ error: "bad_input" }, 400); }
  const email = String(body.email ?? "").trim().toLowerCase();

  try {
    if (body.action === "start") {
      const { otp } = await rpc("mma_signup_start", { p_email: email, p_name: body.name ?? "" });
      if (!BREVO || !SENDER) return reply({ sent: false, demo_code: otp });
      await send(email, `${otp} is your Mma Skin Studio code`, shell("Your code",
        `<p style="font-size:15px;line-height:1.6;margin:0 0 20px">Enter this code on the website to finish signing up. It works for 15 minutes.</p>
         <div style="font-size:34px;letter-spacing:10px;font-weight:bold;background:#f3e3d3;border-radius:14px;padding:18px;text-align:center">${otp}</div>
         <p style="font-size:13px;color:#8a8278;margin:20px 0 0">Didn't ask for this? You can ignore this email.</p>`));
      return reply({ sent: true });
    }
    if (body.action === "verify") {
      const res = await rpc("mma_signup_verify", { p_email: email, p_otp: String(body.otp ?? "") });
      if (res.error) return reply(res);
      if (BREVO && SENDER && !res.returning) {
        const hi = res.name ? `Welcome, ${esc(res.name)}` : "Welcome to Mma";
        await send(email, "Welcome to Mma Skin Studio 🌿", shell(hi,
          `<p style="font-size:15px;line-height:1.6;margin:0 0 18px">Thank you for joining us. Here is ${naira(res.value)} off your first order:</p>
           <div style="font-size:24px;letter-spacing:3px;font-weight:bold;border:2px dashed #b8653d;color:#b8653d;border-radius:14px;padding:16px;text-align:center">${res.code}</div>
           <p style="font-size:15px;line-height:1.6;margin:20px 0 0">Add it at checkout. Not sure what your skin needs? Book a consultation with our esthetician in Lagos Island, Ikeja, on video or on WhatsApp.</p>
           ${SITE ? `<p style="margin:24px 0 0"><a href="${SITE}" style="background:#1f2b25;color:#fff;text-decoration:none;padding:13px 22px;border-radius:999px;font-size:14px">Visit the shop</a></p>` : ""}`)).catch(() => {});
      }
      return reply(res);
    }
    return reply({ error: "bad_input" }, 400);
  } catch (e) {
    const m = String((e as Error).message);
    const known = ["bad_email", "wait", "no_code", "expired", "too_many", "email_failed"].find((k) => m.includes(k));
    return reply({ error: known ?? "server" }, known ? 400 : 500);
  }
});
