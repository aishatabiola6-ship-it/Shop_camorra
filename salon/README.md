# Salon booking demo (Mane & Muse)

A booking site for salons, spas, barbers, nail and lash techs, makeup artists and anyone who takes appointments. Use it to show prospects what online booking looks like.

Customers:
- pick one or more services (with prices and how long each takes)
- choose a stylist, or "Anyone free"
- pick a date and an open time (taken slots are hidden, and closed days are greyed out)
- enter their name and WhatsApp number
- pay a deposit (simulated, no money is charged) and get a booking code
- send the booking to the salon on WhatsApp in one tap
- see and cancel their bookings under **My bookings**

The owner sees every appointment by stylist, with expected takings and deposits, under **Owner view** (`#owner`), and can mark people as arrived or no-show. Sample bookings fill the calendar so the demo looks busy.

Plain HTML, no build step. Open `index.html` in a browser.

## Making a sample for a prospect

Everything you change is at the top of the `<script>` in `index.html`:

- `SALON`: name, tagline, area, address, WhatsApp number, opening hours, deposit percentage, booking policy and bank details
- `CATEGORIES`: the service groups shown as tabs
- `SERVICES`: each service's name, group, price, length in minutes and description
- `STAFF`: each stylist's name, role and which groups they do

Bookings are saved in the visitor's own browser, which is fine for a demo. For a paying client, bookings need a backend (for example Supabase, as Blush uses) so they reach the salon from any phone, plus real payments (for example Paystack) and reminder messages.
