# Oriel

A Lagos perfume house selling designer perfumes (YSL, Chanel, Dior, Tom Ford…), Arabian perfumes (Lattafa, Afnan, Armaf, Rasasi…) and its own house blends. It's built like Blush: customers browse, pick a size, and check out with delivery fees by state. Payment is simulated (no money is charged), and every order can also be sent on WhatsApp.

Everything for this site lives in this `oriel/` folder, so it can move to its own repository or domain as it is. It's plain HTML with no build step: open `index.html` in a browser to preview.

## How it works

1. **Splash and cinematic intro**: five full-screen scenes (Arrival → The Maison → The Atelier → Collection → Visit) that zoom into each other on scroll, swipe or tap.
2. **Shop**: delivery state picker, search (by name, brand or note), scent-family chips (Oud, Amber, Floral, Fresh, Woody, Sweet), a campaign banner, tabs (Designer, Arabian, Oriel house, Saved) and the product grid.
3. **Perfume page**: sizes with prices, scent notes (top, heart, base), delivery estimate to the chosen state, quantity, add to bag, ask on WhatsApp.
4. **Bag and checkout**: contact details; delivery by state (standard, plus same-day express and pickup in Lagos; free over a set amount); payment by card (simulated, with a live card preview), bank transfer, or pay on delivery (Lagos only); optional gift wrap with a note.
5. **Confirmation**: order number, delivery date, a tracking strip, payment instructions for transfers, and "Share order on WhatsApp". Past orders are under the orders icon.

Bag, saved perfumes, address and orders live in the visitor's browser. To make orders reach the shop on any device, connect Supabase the same way Blush does (see `../blush/supabase/README.md`).

## Editing

- `products.js`: every perfume's brand, name, line (designer, arabian, house), for whom, scent families, sizes and prices, notes, description and photo. Products without a photo show a drawn bottle in their own colours.
- Top of the `<script>` in `index.html`:
  - `BRAND`: name, WhatsApp number, Instagram, address, hours, gift wrap price
  - `DELIVERY`: zones, fees, days, states, free-delivery threshold, pickup point, bank details for transfers
  - `CHAPTERS`: the intro scenes and their text
- Photos live in `img/`. Put a perfume's photo there and set its `img` in `products.js`.

## Images

Scene 4 and the YSL Libre product use `img/libre.jpg`. Scenes 1, 2, 3 and 5 still show placeholder gradients: drop `scene-1.jpg`, `scene-2.jpg`, `scene-3.jpg` and `scene-5.jpg` into `img/` and they replace them automatically. [PROMPTS.md](PROMPTS.md) has an AI image prompt for each.
