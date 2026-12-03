# Mma Skin Studio

A skincare website with paid skin consultations and a shop. Separate from Strut and Blush.

- **Consultations:** ₦30,000 for 1 hour, Monday–Saturday, 9am–5pm. Customers choose the studio, a video call or a WhatsApp chat. Once a time is booked it disappears for everyone, and the database refuses a second booking for the same hour.
- **₦10,000 code:** every booking gets its own code (e.g. `MMA-7KQ2-XH4D`). At checkout it takes ₦10,000 off the products. It works once, only for a paid booking, and can't be guessed. Customers without a code pay the normal price.
- **Shop:** filter by category and skin concern, bag, checkout with delivery fees by state.
- **Gallery:** the 3D walk-through of products ("New arrivals").
- **Admin page** (`admin.html`): bookings (mark transfers as paid, done, no-show, cancel), orders (status), products (add, edit with photos, price, stock, remove), closed days, and the consultation price, code value, hours and open days.

Payments are a demo (no money is charged), like Blush. Bank transfer bookings hold the time, and their code starts working when you press **Mark paid** in the admin page.

Plain HTML, no build step.

## Editing

At the top of the `<script>` in `index.html`:

- `STUDIO`: name, WhatsApp number, Instagram, studio address, the esthetician's name, photo and bio, bank details for transfers
- `DELIVERY`: delivery zones, fees and states (the fees are also in `mma_place_order` in `supabase/schema.sql`, which is what actually charges them)

Prices, stock, products, closed days, the consultation price, code value and hours are changed in the admin page, not in the code.

Products without a photo show a simple drawing until you add one. Photos go in through the admin page (they're resized and stored in Supabase). Use a plain light background and a portrait shape (about 4:5).

## Database (Supabase project "Bloom")

Mma shares the Supabase project with the Bloom app but uses only its own tables, all starting with `mma_`. It never reads or changes Bloom's tables.

| Table | What it holds | Who can see it |
|---|---|---|
| `mma_bookings` | Every consultation: time, type, customer, payment, code | Admins only |
| `mma_orders` | Every order: customer, address, items, code, totals | Admins only |
| `mma_products` | Products, prices, stock, photos | Everyone reads, admins edit |
| `mma_closed_days` | Days that can't be booked | Everyone reads, admins edit |
| `mma_settings` | Consultation price, code value, hours, open days | Everyone reads, admins edit |
| `mma_admins` | Accounts allowed into `admin.html` | Nobody from the website |

The website books and orders through database functions (`mma_book`, `mma_place_order`, `mma_check_code`, `mma_taken_slots`). They check the time, the price, the stock, the delivery fee and the code on the server, so none of it can be changed from the browser. The public only ever sees which hours are taken, never who booked them.

- `supabase/schema.sql`: tables, rules and functions. Safe to run again.
- `supabase/seed-products.sql`: the shop's 84 products (prices are starting estimates; change them in admin). Re-running it never overwrites products you've edited.
- `img/p/`: product photos, cropped to 4:5. `img/p/lifestyle-foam.jpg` is the home page photo.
- **Options:** a product can have scents or shades (e.g. Tree Hut scrub flavours). Add them in admin as a comma list; customers must pick one, and the order shows which. Options share the product's stock count.

### Admin accounts

Admin accounts live in the same login list as Bloom's users (an Mma admin could also sign in to Bloom, and Bloom users can't get into Mma's admin page). To make an account an admin, run this in the Supabase SQL editor:

    insert into public.mma_admins (user_id) select id from auth.users where email = 'you@example.com';
