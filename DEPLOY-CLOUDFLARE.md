# Deploy Preshy Emporium on Cloudflare Pages

The website and its backend (sign-in emails, orders, payments, admin page) run on **Cloudflare Pages** (free).
You deploy it yourself from your Cloudflare account. No build step is needed.

## 1. Create the project (one time)

1. Log in at **dash.cloudflare.com** → **Workers & Pages** → **Create** → **Pages** tab → **Connect to Git**.
2. Pick GitHub → repository **Shop_camorra**.
3. Settings:
   - **Production branch:** `claude/clever-keller-8zg6mw`
   - **Framework preset:** None
   - **Build command:** *(leave empty)*
   - **Build output directory:** `/` (or `.`)
4. Click **Save and Deploy**. You get an address like `preshy-emporium.pages.dev`.

The file `wrangler.toml` already turns on the `nodejs_compat` setting the backend needs.

## 2. Add the secret settings

**Project → Settings → Variables and Secrets → Add** (type **Secret**, environment **Production**):

| Name | Value |
|---|---|
| `SHEET_WEBHOOK_URL` | the Google Apps Script web-app URL (ends in `/exec`) |
| `SHEET_TOKEN` | the secret phrase from the Google script's TOKEN line |
| `FLW_SECRET_KEY` | Flutterwave secret key (only if using Flutterwave) |
| `FLW_WEBHOOK_HASH` | Flutterwave webhook secret hash (only if using Flutterwave) |
| `ADMIN_PASSWORD` | *(optional)* backup password for /admin |

Then **Deployments → ⋯ on the latest → Retry deployment** so the settings take effect.

## 3. Update the Google script (for the admin page)

Paste the newest `automation/google-apps-script.gs` into Extensions → Apps Script, put your TOKEN and
OWNER_EMAIL back in, Save, run **setupAdmin** once (allow Google Drive), then
**Deploy → Manage deployments → ✏️ → New version → Deploy**.

## 4. Check

- Open `https://<your-project>.pages.dev/api/check-setup` – everything should be ✅.
- Open `https://<your-project>.pages.dev/admin`, type **egwuenuprecious18@gmail.com**, use the emailed code,
  then **Products → Import my current products** (once).

## Addresses

- Shop: `https://<your-project>.pages.dev`
- Admin: `https://<your-project>.pages.dev/admin`
- Webhooks: `https://<your-project>.pages.dev/api/flutterwave-webhook`
- Setup check: `https://<your-project>.pages.dev/api/check-setup`

## Deploying changes

Every push to the production branch redeploys automatically. To decide yourself when it goes live:
**Settings → Builds → Branch control → turn off automatic deployments**, then use
**Deployments → Create deployment** when you're ready.

## Custom domain

**Project → Custom domains → Set up a domain** (e.g. preshyemporium.com). Cloudflare shows no
"powered by" badge.
