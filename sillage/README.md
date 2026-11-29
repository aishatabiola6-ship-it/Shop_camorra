# Sillage

A cologne and perfume store, separate from Strut and Blush: designer and Arabian fragrances for him, for her and unisex. Customers filter by who it's for and by scent family (Fresh, Woody, Amber, Floral, Oud, Gourmand), pick a size, and check out with delivery fees by state. The order opens in WhatsApp, ready to send to the shop.

Everything for this site lives in this `sillage/` folder. Plain HTML, no build step. Open `index.html` in a browser to preview.

## Editing

- `products.js`: each fragrance's name, brand, who it's for, scent family, sizes and prices, notes, photos and description.
- Top of the `<script>` in `index.html`:
  - `SHOP`: shop name, WhatsApp number, Instagram and TikTok links
  - `DELIVERY`: delivery zones, fees, days, states and the free-delivery threshold (`freeOver`)
- Photos live in `img/`.

The bag and the customer's delivery details are kept in their browser, so they are still there when they come back.

## Welcome page, accounts and emails

Visitors first see a welcome page where they can create an account, sign in, or browse first. Checkout needs an account, so every order gets a confirmation email.

- **Create an account:** name and email, then a 6-digit code by email, then a password. A welcome email follows.
- **Sign in:** email and password. "Forgot password?" sends a new code to reset it.
- **Account** (top right): inbox, past orders, sign out.
- **After an order:** an order confirmation email, and the order opens in WhatsApp as before.

Accounts are kept in the visitor's own browser (passwords are salted and hashed, never stored as text), so an account works on the device it was made on. Accounts that work across devices need a backend such as Supabase, like Blush.

Until `EMAIL.scriptUrl` is filled in at the top of the script in `index.html`, emails only appear in the on-site inbox with a pop-up. To send real emails from Gmail, follow [email/SETUP.md](email/SETUP.md) with `email/sillage-email.gs`.

## Publishing

Cloudflare Pages project `sillage-site`, connected to this GitHub repository with `sillage` as the output folder, the same way as Blush (`blush-site`).

## For Her and For Him looks

The For Her tab switches the shop to a soft rose look (italic type, rounded shapes, pink glow) and For Him to a black-and-steel look (bold uppercase type, sharp edges). Product pages take the look of the product. Banner photos and words are in `MODES` in `index.html`; colours are in the `[data-mode=her]` and `[data-mode=him]` styles.
