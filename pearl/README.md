# Pearl Pop

A one-page bubble tea shop, separate from Strut and Blush. The hero has a flavour picker: each flavour swaps the giant 3D title, the drink colour, the splash and the background. Customers build an order from the menu (size + tapioca or popping pearls) and send it to the shop as a ready-made WhatsApp message.

Everything lives in `index.html`; no build step and no photos needed (the cups are drawn in SVG, so new flavours are just colours).

## Editing

At the top of the `<script>`:

- `SHOP`: name, WhatsApp number, city, address, hours, Instagram and TikTok
- `SIZES` / `PEARLS`: prices and the popping-pearl extra
- `FLAVOURS`: each drink's name, big title word, description, colours (`c1`→`c3` drink, `letter`/`letterD` title, `bg` panel), topping (`berry`, `cream`, `cookie`, `nuts`, `fruit`) and optional `drizzle` syrup colour
