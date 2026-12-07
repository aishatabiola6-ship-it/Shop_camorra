# Sartoria Nera

A one-page site for a bespoke tailoring house, told as a scroll story: **The Anatomy of a Suit**. As the visitor scrolls, a suit builds itself under a spotlight, one layer at a time:

1. **A Shirt of Pure Cotton**: the shirt appears over a gold paper pattern
2. **Structure, Held Close**: the tie drops, the waistcoat closes in from both sides, the buttons pop on
3. **Built on Full Canvas**: the horsehair canvas and basting stitches, then the cloth laid over them from the hem up
4. **The Complete Silhouette**: trousers, pocket square, and a hat that floats down onto an invisible head
5. **A Language of Colour**: the cloth changes as you scroll (Nero, Midnight, Chalk Stripe, Ivory, Oxblood), or tap a swatch to choose
6. **The Last Quarter-Inch**: the view zooms into the cuff while a needle sews the sleeve buttonholes
7. **Tailoring for the few**: the call to book a fitting

Every garment, light beam, dust mote and stitch is drawn in code (SVG and canvas). There are no photos, videos or AI images, so the whole page is one small HTML file and stays sharp at any zoom.

Booking sends the visitor's name, number, occasion and date to the shop as a ready-made WhatsApp message.

## Editing

At the top of the `<script>` in `index.html`:

- `SHOP`: name and WhatsApp number
- `CLOTHS`: each cloth's name, description and colours (`c1` lit side, `c2` shadow, `tie`, `trou` trousers, `chalk: 1` for a pin stripe)
- `CHAPTERS` / `TOTAL`: where each chapter starts, in screens of scrolling

The words for each chapter are in the `<section class="copy">` blocks. Plain HTML, no build step: open `index.html` in a browser.
