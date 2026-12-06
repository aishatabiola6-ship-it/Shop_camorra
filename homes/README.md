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
- Shortlets: guests pick dates on a calendar that shows each night's price, see the full total, and send a booking request on WhatsApp

## Editing

- `listings.js`: every property (price, deal, type, area, beds, baths, size, title document, features, photos, agent) and the agents.
  Rent prices are per year. Add `status:"Under offer"`, `"Sold"` or `"Let"` to show a ribbon.
- Top of the `<script>` in `index.html`: `SITE` holds the agency name, WhatsApp number, phone, Instagram and the payment calculator's default deposit, interest rate and years.
- Photos go in `img/`. A listing with no photos shows a drawn illustration of its property type instead.

## Shortlets and custom prices

A shortlet is a listing with `deal:"shortlet"`. `price` is the usual price per night, and its `shortlet:{...}` block sets the rest (see the two examples at the end of `LISTINGS` in `listings.js`):

- `weekend`: price for Friday and Saturday nights
- `seasons`: price for a date range, e.g. `{name:"Detty December", from:"2026-12-15", to:"2027-01-05", price:140000, minNights:3}` (`to` is the last night)
- `dates`: a price for one night, e.g. `{"2026-12-31":250000}`
- `minNights`, `discounts` (e.g. `{nights:7, pct:10}`), `cleaning`, `caution` (refundable deposit)
- `maxGuests`, `includedGuests`, `extraGuest` (price per extra guest per night)
- `checkIn`, `checkOut`, `rules`
- `booked`: blocked dates as `[first night, checkout day]`, e.g. `["2026-12-20","2026-12-23"]` blocks the 20th, 21st and 22nd

For each night the page uses a date price first, then a season, then the weekend price, then `price`. Booking requests go to the listing's agent on WhatsApp; nothing is paid on the site. Update `booked` when a booking is confirmed.

## Look

Colours are the Ivory & Espresso palette (warm ivory, espresso brown, a soft gold glow), set as CSS variables at the top of the `<style>` in `index.html`.

## Welcome video

Until a video is added, the welcome section shows a drawing of a warmly lit living room. To use a video instead:

1. Use a video you own (a walkthrough of one of your listings) or a free stock video whose licence allows business use (for example from Pexels or Pixabay). Don't use clips saved from other people's Instagram, TikTok or Pinterest.
2. Export it as MP4 (H.264), ideally 10–30 seconds and under 5 MB. Upright or sideways both work.
3. Save it as `video/welcome.mp4`, and optionally a still frame as `video/welcome.jpg`.

It plays muted on a loop with a pause button, and stays still for visitors who turn off motion. To change the file names or the "Video tour" label, edit `WELCOME_VIDEO` in the script of `index.html`.
