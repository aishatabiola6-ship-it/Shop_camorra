# Pearl Pop

A one-page bubble tea shop, separate from Strut and Blush. The hero has a flavour picker: each flavour swaps the giant 3D title, the drink colour, the splash and the background. Customers build an order from the menu (size + tapioca or popping pearls) and send it to the shop as a ready-made WhatsApp message. There is no sign-up: at checkout the customer gives only their name, phone number and delivery location (an area in Ikeja plus street or landmark). These are remembered on their phone for next time.

Customers pay on the website with Flutterwave (card, bank transfer or USSD). After paying, a **Track my order** screen shows the order steps and a rider moving on a map of Ikeja with a live ETA, and a button sends the receipt to the shop on WhatsApp. The rider's route and timing are animated in the browser: there is no live GPS. If the customer closes it, a "Track my order" button stays on the page until the order is delivered. Customers can still send an unpaid order on WhatsApp from a small link under the Pay button.

A welcome screen greets visitors once per visit. Add `#welcome` to the end of the address to see it again.

For screen recordings, add `#demo`: payment uses a stand-in sheet (no money moves) and the delivery is sped up.

Everything lives in `index.html` (no build step). Drink photos are in `img/`: each flavour has a cut-out cup with a transparent background (`img/<name>.webp`) and a small copy for the picker and order list (`img/thumb/<name>.webp`). The splash, pearls, ice and sparkles are drawn in code and recolour themselves for each flavour.

## Where it lives

The site is served by Cloudflare Pages at https://pearl-pop.pages.dev (project `pearl-pop`, built from the `pearl` folder on `main`). Every merge to `main` updates it. Visitors who open the GitHub Pages address are sent to Cloudflare.

## Editing

At the top of the `<script>`:

- `SHOP`: name, WhatsApp number, city, address, hours, Instagram and TikTok, and `palette` (`twilight`, `matcha`, `taro`, `caramel`, `ocean`, `sunset` or `berry` or `noir`; the colours are in the `[data-palette]` blocks at the top of the `<style>`), and `match`: `"off"` keeps one palette everywhere, `"hero"` lets the top of the page take each drink's palette (set with `pal` in `FLAVOURS`), `"page"` does it for the whole page. To preview without changing anything, open the page with `#match-hero`, `#match-page` or `#palette-taro` at the end of the address
- `deliveryFee`: flat delivery fee in Ikeja, added to every order
- `flutterwaveKey`: your Flutterwave public key. `FLWPUBK_TEST-…` only takes test payments; put your live `FLWPUBK-…` key here to take real money
- `receiptEmail`: optional, your email, so Flutterwave's payment receipts come to you (customers aren't asked for an email)
- `rider`: the rider name and rating shown on the tracking screen
- `deliveryNote`: the line shown under the order total
- `AREAS`: the delivery areas in the checkout list (Ikeja only)
- `BEG` / `BEG_ANY` / `YAY`: the "pick me" lines the menu cups say, and what they say when added
- `PRICES`: each flavour's price for a regular cup with tapioca (₦8,500–₦10,500)
- `SIZES` / `PEARLS`: the Large (+₦1,000) and popping-pearl (+₦500) extras, so every drink costs ₦8,500–₦12,000
- `FLAVOURS`: each drink's photo (`img`), name, big title word, description, and colours (`letter`/`letterD` title, `bg` glow, `splash`/`splashD` splash, `bit` floating bits)

To add a flavour, add a cut-out cup photo as `img/<name>.webp` (about 760px tall) plus a 180px-tall copy in `img/thumb/`, then add a line to `FLAVOURS`. Photos of the same angle and lighting look best side by side.
