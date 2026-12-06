# Mma Skin Studio

A skincare website with paid skin consultations and a shop. Separate from Strut and Blush.

- **Welcome pages:** on a first visit, people see a welcome page, a short page about skincare, then a sign-up. They enter their name and email, get a 6-digit code by email, type it in, and receive a **GLOW-XXXX-XXXX** code for ₦5,000 off their first order plus a welcome email. "Skip to the shop" is on every step, and the **Join** button reopens it.
- **Consultations:** ₦30,000 for 1 hour, Monday–Saturday, 9am–5pm. Customers choose a studio (**Lagos Island** in Lekki Phase 1 or **Ikeja** in Ikeja GRA), a video call or a WhatsApp chat. Once a time is booked it disappears for everyone, and the database refuses a second booking for the same hour.
- **₦10,000 code:** every booking gets its own code (e.g. `MMA-7KQ2-XH4D`) for ₦10,000 off products. Codes work once and can't be guessed. One code (GLOW or MMA) per order.
- **Payments:** Flutterwave (card, bank transfer, USSD). In demo mode nothing is charged.
- **Shop:** filter by category, skin concern or search; options (scents, shades); bag; checkout with delivery fees by state, or pick up at either studio.
- **Gallery:** the 3D walk-through of products ("New arrivals").
- **Admin page** (`admin.html`): bookings (with studio), orders, sign-ups, products, closed days, prices, hours and the Flutterwave settings.

## How it's built

The website is a React app in `app/` (Vite, TypeScript, Tailwind CSS, Motion, Radix, input-otp, shadcn/ui-style components). It builds into this folder: `index.html` and `assets/`. `admin.html` is plain HTML and needs no build.

    cd mma/app
    npm install
    npm run build     # writes ../index.html and ../assets/

Commit the built `index.html` and `assets/` so the site can be hosted as static files.

## Editing

In `app/src/lib/config.ts`:

- `STUDIO`: name, WhatsApp number, Instagram link (empty = the icon shows with no link), hours, the esthetician's name, photo and bio
- `PLACES`: the two studios. Put the exact street addresses here when they're final
- `DELIVERY`: delivery zones, fees and states (the fees are also in `mma_place_order`, which is what actually charges them)

Prices, stock, products, closed days, the consultation price, both code values, hours and payments are changed in the admin page, not in the code.

## Skincare routine tracker

The checklist icon at the top (and the "Your routine, ticked off" band) opens **My routine**:

- **Today:** morning and night checklists, a streak, and a nudge when a product is probably running low (estimated from when it was added: sunscreen about 40 days, serums 50, moisturisers 60, cleansers and toners 75), with a one-tap reorder.
- **My routine:** add products from the shop or things the customer already owns, choose morning and/or night, and add two daily reminders to the phone's calendar (a downloaded `.ics` file).
- **Progress:** a weekly check-in (breakouts, dryness, oiliness, glow) with an optional photo. Photos stay on the phone (IndexedDB) and are never uploaded.

Routines are saved in the customer's browser, so no account is needed. After an order, the shop offers to add the products to the routine.

**Routines from the esthetician:** in the admin page, a paid booking has a **Set routine** button. The routine is saved in `mma_routines` against the booking code; the client's site fetches it with `mma_get_routine(code)` (only for paid, not-cancelled bookings) and offers "Use this routine". Database setup: `supabase/03-routines.sql`.

## Turning on real payments (Flutterwave)

1. Create a Flutterwave business account and get your API keys (Settings → API keys).
2. Supabase → Edge Functions → Secrets: add `FLW_SECRET_KEY` with your **secret** key.
3. Admin page → Prices, hours & payments: paste your **public** key (`FLWPUBK-…`) and tick **Take real payments**.

When it's on, a booking or order only counts as paid when the `mma-pay` function has checked with Flutterwave that the payment really succeeded for the full amount in naira. An unpaid booking holds its time for 30 minutes; an unpaid order holds its stock for 2 hours, then is cancelled automatically.

## Sending the emails (Brevo)

The sign-up code and welcome email are sent by the `mma-signup` function through Brevo (free for 300 emails a day).

1. Create a Brevo account, add and verify the sender email (e.g. hello@yourdomain).
2. Create an API key (SMTP & API → API keys).
3. Supabase → Edge Functions → Secrets: add `BREVO_API_KEY` and `BREVO_SENDER` (the verified sender email). Optional: `MMA_SITE_URL` (adds a "Visit the shop" button to the welcome email).

Until `BREVO_API_KEY` is set, the sign-up page shows the code on screen instead of emailing it, so the flow can be tried.

## Database (Supabase project "Bloom")

Mma shares the Supabase project with the Bloom app but uses only its own tables, all starting with `mma_`. It never reads or changes Bloom's tables.

| Table | What it holds | Who can see it |
|---|---|---|
| `mma_bookings` | Every consultation: time, type, customer, payment, code | Admins only |
| `mma_orders` | Every order: customer, address, items, code, totals | Admins only |
| `mma_products` | Products, prices, stock, photos | Everyone reads, admins edit |
| `mma_closed_days` | Days that can't be booked | Everyone reads, admins edit |
| `mma_settings` | Consultation price, code values, hours, open days, Flutterwave public key, demo/live | Everyone reads, admins edit |
| `mma_signups` | Welcome sign-ups: email, name, GLOW code and whether it's used (the 6-digit code is stored only as a hash) | Admins only |
| `mma_admins` | Accounts allowed into `admin.html` | Nobody from the website |

The website books and orders through database functions (`mma_book`, `mma_place_order`, `mma_check_code`, `mma_taken_slots`). They check the time, the price, the stock, the delivery fee and the code on the server, so none of it can be changed from the browser. The public only ever sees which hours are taken, never who booked them.

- `supabase/schema.sql`: tables, rules and functions. Safe to run again.
- `supabase/02-welcome-payments.sql`: run after schema.sql. Sign-ups, studio choice, Flutterwave. Safe to run again.
- `supabase/functions/mma-signup`, `supabase/functions/mma-pay`: the two edge functions (sign-up emails, payment check). They use the service key, which only exists inside Supabase.
- `supabase/seed-products.sql`: the shop's 88 products (prices are starting estimates; change them in admin). Re-running it never overwrites products you've edited.
- `img/p/`: product photos, cropped to 4:5. `img/p/lifestyle-foam.jpg` is the home page photo.
- **Options:** a product can have scents or shades (e.g. Tree Hut scrub flavours). Add them in admin as a comma list; customers must pick one, and the order shows which. Options share the product's stock count.

### Admin accounts

Admin accounts live in the same login list as Bloom's users (an Mma admin could also sign in to Bloom, and Bloom users can't get into Mma's admin page). To make an account an admin, run this in the Supabase SQL editor:

    insert into public.mma_admins (user_id) select id from auth.users where email = 'you@example.com';
