# Oriel

A cinematic one-page site for Oriel, a Lagos perfume house. Instead of scrolling down a page, visitors move through five full-screen scenes. Each scroll, swipe, arrow key or click on the chapter bar zooms into the next one:

1. **Arrival**: an aerial view of the city and the maison
2. **The Maison**: the building's entrance with the name on the front
3. **The Atelier**: inside, where the perfumes are made
4. **Collection**: four fragrances with notes and prices, ordered on WhatsApp
5. **Visit**: address, hours, consultation booking

Everything for this site lives in this `oriel/` folder, separate from Strut and Blush, so it can move to its own repository or domain as it is. It's plain HTML with no build step: open `index.html` in a browser to preview.

## Editing

At the top of the `<script>` in `index.html`:

- `BRAND`: name, city, WhatsApp number, Instagram, address, hours, optional ambient sound
- `CHAPTERS`: each scene's photo or video and the text on its card
- `FRAGRANCES`: name, notes, price and bottle colour

## Images

Until real photos exist, each scene shows a placeholder gradient (and a drawn bottle on the collection scene). Drop `scene-1.jpg` … `scene-5.jpg` into `img/` and they replace the placeholders automatically. [PROMPTS.md](PROMPTS.md) has a ready-made AI image prompt for each scene.
