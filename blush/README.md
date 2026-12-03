# Blush

A makeup store, separate from Strut: lips, cheeks, eyes, face, sets and brushes from Dior, YSL, Huda Beauty, Charlotte Tilbury, Rare Beauty and more. Customers browse as a guest or sign in, pick a shade, and check out with delivery fees by state. Payment is simulated (no money is charged), and every order can also be sent on WhatsApp.

Everything for this site lives in this `blush/` folder, so it can move to its own repository or domain as it is.

Plain HTML, no build step. Open `index.html` in a browser to preview.

## Editing

- `products.js`: every product's name, category (`cat`), price, shades, photos and description. Tabs are categories and the filter chips are brands.
- Top of the `<script>` in `index.html`:
  - `SHOP`: shop name, WhatsApp number, Instagram and TikTok links
  - `EMAIL`: the Google Apps Script web app URL for real emails
  - `DELIVERY`: delivery zones, fees, days and states
- Photos live in `img/` (small copies for emails and order lists in `img/thumb/`).

## Gallery

Below "Blush favourites" is a 3D gallery: a corridor of framed products you walk through. On the home page it strolls slowly and you can drag it; "Enter the gallery" (or the Gallery link, or `#gallery` in the address) opens it full screen, where scrolling, dragging, the arrow buttons and the arrow keys walk. Tap a frame to open the product. Products with a "New" badge come first, then everything else, so new and edited products from the admin page show up on their own. It uses each product's first photo.

## Accounts, orders and admin (Supabase)

Accounts, orders, saved addresses, prices and sold-out status live in Supabase, so they work on any device and every order reaches the shop. The bag and the on-site inbox stay in the visitor's browser. Shop owners manage orders and products at `admin.html`. See [supabase/README.md](supabase/README.md).

## Emails

Until `EMAIL.scriptUrl` is filled in, emails (sign-up and sign-in codes, welcome, order confirmation) only appear in the on-site inbox (Account → Inbox). To send real emails from Gmail, follow [email/SETUP.md](email/SETUP.md) with `email/blush-email.gs`.
