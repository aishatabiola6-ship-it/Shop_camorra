# Sartoria Nera

A one-page site for a bespoke tailoring house, told as a scroll story: **The Anatomy of a Suit**. As the visitor scrolls, a suit builds itself under a spotlight, one layer at a time:

1. **A Shirt of Pure Cotton**: the pattern drawing gives way to the shirt
2. **Structure, Held Close**: the waistcoat
3. **Built on Full Canvas**: the canvas inside the jacket, drawn over the photo
4. **The Complete Silhouette**: the camera pulls back to the full three-piece and fedora
5. **A Language of Colour**: the photo changes cloth as you scroll (Nero, Chalk Stripe, Ivory), or tap a swatch to choose
6. **The Last Quarter-Inch**: the camera zooms into the cuff
7. **Tailoring for the few**: the call to book a fitting

The opening is a gold paper-pattern drawing made in code. From chapter I the story moves through photos in `img/`: a camera pans and zooms across each one as you scroll, gold labels pin to details (buttons, collar, cuff), and in chapter III a gold "x-ray" of the horsehair canvas is drawn over the chest.

Booking sends the visitor's name, number, occasion and date to the shop as a ready-made WhatsApp message.

## Editing

At the top of the `<script>` in `index.html`:

- `SHOP`: name and WhatsApp number
- `SHOTS`: the photos and their sizes in pixels
- `SCENES`: which photo each chapter shows and how the camera moves (`from` / `to` are `[x, y, zoom]`)
- `COLOURS`: the cloths in chapter V, each with its photo and swatch
- `LABELS`: the gold labels: which photo, which point (in photo pixels), and the words
- `CHAPTERS` / `TOTAL`: where each chapter starts, in screens of scrolling

To swap a photo, replace the file in `img/` and update its size in `SHOTS`. If the new photo is framed differently, adjust the label points and camera views for it. Photos all lit from above on a dark background blend best.

The words for each chapter are in the `<section class="copy">` blocks. Plain HTML, no build step: open `index.html` in a browser.
