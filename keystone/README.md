# Keystone Realty

A real estate broker site, separate from Strut and Blush: homes, apartments and land for sale or rent in Lagos, Abuja and Port Harcourt. Visitors search and filter listings, save a shortlist, open a property for details and a mortgage estimate, and book a viewing. Viewing requests, shortlists and "sell or let my property" forms are sent on WhatsApp.

Everything for this site lives in this `keystone/` folder. Plain HTML, no build step: open `index.html` in a browser to preview.

## Editing

- `listings.js`: every property: title, area, city, sale or rent, type, price (rent is per year), beds, baths, size, features, description, title document, status (`new`, `offer`, `sold`, `let`) and whether it's featured. The comment at the top explains each field.
- Top of the `<script>` in `index.html`:
  - `AGENCY`: name, WhatsApp number, phone, email, address, Instagram and the mortgage calculator's default rate, term and deposit
  - `AREAS`: the neighbourhoods shown under "Explore by area"
  - `BUDGETS`: the price options in the search and filters

## Photos

Put photos in `img/` and list them in a property's `photos`, e.g. `photos: ["lekki-duplex-1.jpg", "lekki-duplex-2.jpg", "lekki-duplex-3.jpg"]`. The first photo is the cover. Until a property has photos, the site draws an illustration of it.

## Sharing a property

Every property has its own link (`index.html#p/lk-401`), which opens straight to that property. The Share buttons copy it or send it on WhatsApp.

## Showcase

The listings and prices are examples. The footer says so; remove that line once the listings are real.
