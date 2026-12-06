# Keyhaven Realty

A real estate broker website, separate from Strut and Blush: houses, apartments, terraces, land and offices for sale and rent in Lagos, Abuja and Port Harcourt.

Everything for this site lives in this `homes/` folder, so it can move to its own repository or domain as it is.

Plain HTML, no build step. Open `index.html` in a browser to preview.

## What visitors can do

- Search by buy/rent, location, type, bedrooms and max price; sort by price or bedrooms
- Open a listing: photos, key facts, features, title document, and a monthly payment estimate for homes for sale
- Book a viewing: the form opens WhatsApp to the listing's agent with the property, date and time filled in
- Save listings with the heart (kept in their browser) and share a direct link to any listing (`#p=listing-id`)
- Owners can ask to sell, let, value or manage their property through the "Sell or let" form (also via WhatsApp)

## Editing

- `listings.js`: every property (price, deal, type, area, beds, baths, size, title document, features, photos, agent) and the agents.
  Rent prices are per year. Add `status:"Under offer"`, `"Sold"` or `"Let"` to show a ribbon.
- Top of the `<script>` in `index.html`: `SITE` holds the agency name, WhatsApp number, phone, Instagram and the payment calculator's default deposit, interest rate and years.
- Photos go in `img/`. A listing with no photos shows a drawn illustration of its property type instead.

## Welcome video

The welcome section plays `video/tour.mp4` muted on a loop, with `video/tour-poster.jpg` shown while it loads (and instead of playing for visitors who turn off motion). Visitors can pause it.
To use another video: export it as MP4 (H.264), upright, 15–30 seconds, ideally under 5 MB, and replace those two files. Keep the names, or change `src` and `poster` on the `<video>` in `index.html`.
