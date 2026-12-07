# Keyhaven Stays

A shortlet booking website (design concept): serviced apartments in Lagos and Abuja, booked by the night.

Everything for this site lives in this `homes/` folder. Plain HTML, no build step. Open `index.html` in a browser to preview.
Live demo: https://keyhaven-concept.aishatabiola6.workers.dev

## What guests can do

- Search by city, number of guests, bedrooms and price per night; sort by price, bedrooms or guests
- Open an apartment: photos, amenities, house rules, check-in times and the full price list
- Pick dates on a calendar that shows each night's price, see the total (with discounts, cleaning and caution deposit), and send the booking request on WhatsApp
- Save apartments with the heart and share a link to any apartment (`#p=apartment-id`)
- Owners can ask to host their apartment through the "Host with us" form (also via WhatsApp)

## Editing

- `listings.js`: every apartment and its custom prices, plus the hosts (`AGENTS`) whose WhatsApp receives booking requests.
- Top of the `<script>` in `index.html`: `SITE` holds the name, WhatsApp number, phone and Instagram.
- Each apartment has its own photo folder, such as `img/apt1/` with `01.jpg`, `02.jpg` and so on (cover first). In `listings.js`, `imgs: photos("apt1", 8)` loads 8 of them. An apartment with no photos shows a drawn illustration instead.
- The footer says the site is a design concept with sample apartments and prices. Remove that line once the apartments are real.

## Shortlets and custom prices

Every apartment has `deal:"shortlet"`. `price` is the usual price per night, and its `shortlet:{...}` block sets the rest (see `listings.js`):

- `weekend`: price for Friday and Saturday nights
- `seasons`: price for a date range, e.g. `{name:"Detty December", from:"2026-12-15", to:"2027-01-05", price:200000, minNights:3}` (`to` is the last night)
- `dates`: a price for one night, e.g. `{"2026-12-31":350000}`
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
