# Deploy Preshy Emporium (Cloudflare Pages + Supabase)

- **Cloudflare Pages** hosts the website and its small server (`/api/...`).
- **Supabase** (project "Preshy Emporium", `tjwqiamhgqngfihkapho`) holds customer accounts, orders and products with stock.
- **Gmail** sends every email from the admin address, **egwuenuprecious18@gmail.com**, through a tiny Google script (no spreadsheet).

No build step. You deploy it yourself from your Cloudflare account.

---

## 1. Email script (in the admin Gmail – once)

Signed in as **egwuenuprecious18@gmail.com**:

1. Go to **script.google.com** → **New project**. Delete what's there and paste all of `automation/email-script.gs`.
2. On the line `const TOKEN = "PASTE-YOUR-SECRET-PHRASE-HERE";` put a long secret phrase you make up. Save.
3. In the function drop-down choose **setup** → **▶ Run** → allow access.
4. **Deploy → New deployment → ⚙ → Web app**. Execute as **Me**, Who has access **Anyone** → **Deploy**.
5. Copy the **Web app URL** (ends in `/exec`).

### 1b. Or: send emails without any Google login (Brevo)

If you'd rather not use a Google script, create a free **Brevo** account (brevo.com, 300 emails/day):
1. **Senders, Domains & Dedicated IPs → Senders → Add a sender**: name *Preshy Emporium*, the address emails should come from (e.g. egwuenuprecious18@gmail.com). Brevo emails that address a verification link – the owner clicks it once.
2. **SMTP & API → API Keys → Generate a new API key** → copy it.
3. In Cloudflare add the secrets `BREVO_API_KEY` (the key) and `EMAIL_FROM` (the verified sender address). `EMAIL_SCRIPT_URL` / `EMAIL_TOKEN` are then not needed.
   (Resend works the same way with `RESEND_API_KEY` + `EMAIL_FROM`, but needs a verified domain to email customers.)

### 1c. Launching before email is set up

Customers don't need an account at all: at checkout they enter a name and email, pay through Bachs, and add their
delivery details afterwards. (Signing up is optional and only gives saved details + order history.)

The shop works with **no email at all**:
- Customers create an account with a password (no emailed code). An email that already has an account can't be re-registered.
- The admin logs in at `/admin` with **"Log in with a password instead"** – add the secret `ADMIN_PASSWORD` in Cloudflare (a strong password only the owner knows).
- Orders still appear in the admin page; only the emails (order confirmations, alerts) are missing until you add Brevo or the script.
- When email is added later (step 1 or 1b), customers go back to the emailed-code sign-up automatically.

## 2. Supabase (already set up)

The database, security rules, stock rules, photo storage and the 32 products are already loaded.

1. Open **supabase.com/dashboard → Preshy Emporium → Project Settings → API Keys**.
   Copy the **service_role / secret** key. It goes only into Cloudflare (step 4) – never into the website or chat.
2. **Authentication → Sign In / Providers → Email**: turn **off** "Allow new users to sign up".
   (Customers still sign up on the shop – the shop creates accounts after checking the emailed code.)

## 3. Create the Cloudflare project

The repo deploys as a Cloudflare **Worker with static assets** (`wrangler.toml` + `worker.js`) – this is what Cloudflare's
"Create application → Import a repository" creates by default.

1. **dash.cloudflare.com → Workers & Pages → Create application → Import a repository** → GitHub → **Shop_camorra**.
2. Project/Worker name **`preshy-emporium`** (it must match `name` in `wrangler.toml`).
3. Production branch **`claude/clever-keller-8zg6mw`**, Build command *(empty)*, Deploy command **`npx wrangler deploy`** (the default).
4. **Save and Deploy**. You get an address like `preshy-emporium.<your-name>.workers.dev`.

(The older Pages route still works too: Pages → Connect to Git, output directory `/`, and the `functions/` folder serves `/api`.)

## 4. Add the secret settings

**Project → Settings → Variables and secrets → Add** (type **Secret**):

| Name | Value |
|---|---|
| `SUPABASE_URL` | `https://tjwqiamhgqngfihkapho.supabase.co` |
| `SUPABASE_SERVICE_ROLE_KEY` | the service_role key from step 2 |
| `EMAIL_SCRIPT_URL` | the Web app URL from step 1 |
| `EMAIL_TOKEN` | the secret phrase from step 1 |
| `BACHS_SECRET_KEY` | Bachs secret key – `sk_sandbox_…` to test, the live `sk_…` key to go live |
| `BACHS_WEBHOOK_SECRET` | Bachs webhook signing secret `whsec_…` (step 4b) |

(The old `FLW_…` settings are only needed if you switch back to Flutterwave.)

### 4b. Bachs webhook

Bachs → **Developer Portal → Webhooks → Add endpoint**:
- URL: `https://<your-site>/api/bachs-webhook`
- Events: `collection.succeeded` (and `payment.failed` if offered)
- Copy the signing secret (`whsec_…`) into `BACHS_WEBHOOK_SECRET`.

The webhook means an order is still marked paid even if the customer closes the page after paying.

After saving, Cloudflare redeploys; if not, push any small change or use **Deployments** to deploy again.

## 5. Check

- `https://<your-site>/api/check-setup` → everything ✅ (it also says which Gmail sends the emails).
- `https://<your-site>/admin` → type **egwuenuprecious18@gmail.com**, enter the emailed code.
- Place a test order: you're sent to the Bachs sandbox page → **simulate a successful transfer** → you come back to
  the delivery-details page. The order shows **Paid ✓** in the admin page and under **Account → My orders**.
- If the payment page doesn't open: **Cloudflare → Deployments → latest → Functions → Real-time logs**, try again,
  and send a screenshot of the `[bachs]` lines.

## Going live with real money

1. Bachs: switch to live and copy the **live** secret key → replace `BACHS_SECRET_KEY`. Add the webhook again in live mode and replace `BACHS_WEBHOOK_SECRET`.
2. In `config.js` set `bachsSandbox: false` (removes the "test mode" note at checkout) and push.
3. Retry the deployment, then do one small real order.

## What customers and the owner get

- **Customers:** sign up with an emailed code + password (works on any phone), saved delivery details,
  **My orders** with live status, "Only N left" / "Sold out", stock reserved when they pay, payment by bank transfer through Bachs.
- **Owner (/admin):** login by emailed code; orders with Paid / Not paid and status
  (Processing → Packed → Out for delivery → Delivered, or Cancelled – which puts the stock back);
  products with price, stock quantity (goes down by itself with each order; **＋ Stock** adds new arrivals), photos (stored in Supabase), add / edit / delete.
- **Emails** (all from egwuenuprecious18@gmail.com): sign-in codes, welcome, new sign-in,
  order confirmation, new-order alert to the owner, admin login codes.

## Addresses

- Shop: `/` · Admin: `/admin` · Setup check: `/api/check-setup` · Bachs webhook: `/api/bachs-webhook`

## Deploying changes

Every push to the production branch redeploys. To publish only when you choose:
**Settings → Builds → Branch control → turn off automatic deployments**, then **Deployments → Create deployment**.

## Custom domain

**Project → Custom domains → Set up a domain**. No "powered by" badge.
