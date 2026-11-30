# Connecting Bloom to real sign-in (Supabase)

Bloom is live at https://bloom-cycle.aishatabiola6.workers.dev, currently in **preview mode**: no emails are sent and data stays in each browser. These steps switch on real accounts.

## 1. Create the project (about 5 minutes)
1. Go to supabase.com, sign up (free), and click **New project**. Pick a region close to your users (for Nigeria: *West EU (London)* or *Central EU (Frankfurt)*).
2. When it's ready, open **SQL Editor → New query**, paste everything from `schema.sql`, and click **Run**. This creates the tables and the privacy rules that stop anyone reading someone else's data.

## 2. Email codes
1. **Authentication → Sign In / Providers → Email**: make sure Email is enabled.
2. **Authentication → Emails → Templates → Magic Link**: replace the body with:
   ```
   <h2>Your Bloom code</h2>
   <p>Enter this code to sign in: <strong>{{ .Token }}</strong></p>
   <p>It expires in 1 hour. If you didn't ask for it, ignore this email.</p>
   ```
   Do the same for the **Confirm signup** template.
3. **Authentication → URL Configuration**: set Site URL to `https://bloom-cycle.aishatabiola6.workers.dev`.
4. Supabase's built-in email sender only allows a few emails an hour. Before real launch, add your own sender under **Authentication → Emails → SMTP Settings** (Resend, Brevo or Postmark all have free tiers).

## 3. Google sign-in
1. In Google Cloud Console, create an **OAuth client ID** (type: Web application).
2. Add the redirect URL Supabase shows you under **Authentication → Providers → Google** (it looks like `https://YOURPROJECT.supabase.co/auth/v1/callback`).
3. Paste the Client ID and Client secret into Supabase and enable Google.

## 4. Apple sign-in (later)
Needs an Apple Developer account ($99/year). Then follow **Authentication → Providers → Apple** in Supabase.

## 5. Send me the two public values
From **Project Settings → API**: the **Project URL** and the **anon public** key. Both are safe to share; the privacy rules from step 1 protect the data. I'll put them in `config.js`, switch on Google (and Apple when ready), and redeploy.
