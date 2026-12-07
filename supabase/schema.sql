-- Preshy Emporium database (Supabase): customer profiles, orders and products with stock.
-- Paste into Supabase → SQL Editor → Run. Safe to run more than once.
--
-- Who does what:
--   * Customers (signed in) read their own profile and orders, and update their own profile.
--   * Everyone reads products.
--   * Orders are created and updated only by the website's server (it checks payments first),
--     using the service_role key that lives in the hosting settings – never in the website.

-- ===== Profiles: one per customer account (name, WhatsApp number, saved delivery address) =====
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  name text,
  phone text,
  address text,
  created_at timestamptz not null default now()
);
alter table public.profiles add column if not exists email text;
create index if not exists profiles_email_idx on public.profiles (lower(email));
alter table public.profiles enable row level security;
drop policy if exists "own profile read" on public.profiles;
create policy "own profile read" on public.profiles for select using (id = (select auth.uid()));
drop policy if exists "own profile update" on public.profiles;
create policy "own profile update" on public.profiles for update using (id = (select auth.uid())) with check (id = (select auth.uid()));

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, name)
  values (new.id, lower(new.email), new.raw_user_meta_data ->> 'name')
  on conflict (id) do update set email = excluded.email;
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ===== Products: everyone reads; the admin page edits them through the server =====
create table if not exists public.products (
  id text primary key,
  data jsonb not null,               -- name, category, description, features, howItWorks, note, images, options
  price integer not null check (price >= 0),
  stock integer not null default 10 check (stock >= 0),
  sort integer not null default 0,   -- lower shows first
  updated_at timestamptz not null default now()
);
alter table public.products enable row level security;
drop policy if exists "anyone reads products" on public.products;
create policy "anyone reads products" on public.products for select using (true);

-- ===== Orders =====
create table if not exists public.orders (
  id bigint generated always as identity primary key,
  no text unique not null,                         -- order ref, e.g. PE-MWNG7P35-X5S6 (also the payment reference)
  user_id uuid references auth.users(id) on delete set null,
  email text,
  name text,
  phone text,
  address text,
  note text,
  items jsonb not null,                            -- [{id, opt, name, price, qty}]
  total integer not null,
  paid integer,                                    -- amount the payment provider confirmed
  payment text not null default 'pending'
    check (payment in ('pending', 'paid', 'check')),
  pay_ref text,                                    -- provider transaction id
  status text not null default 'Awaiting payment'
    check (status in ('Awaiting payment', 'Processing', 'Packed', 'Out for delivery', 'Delivered', 'Cancelled')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists orders_user_idx on public.orders (user_id, created_at desc);
alter table public.orders enable row level security;
drop policy if exists "own orders" on public.orders;
create policy "own orders" on public.orders for select using (user_id = (select auth.uid()));

-- Supabase grants broad table rights by default; keep only what the website needs.
revoke all on public.profiles, public.orders, public.products from anon, authenticated;
grant select on public.products to anon, authenticated;
grant select on public.orders to authenticated;
grant select, update (name, phone, address) on public.profiles to authenticated;

-- ===== Stock =====
-- Creating an order takes stock down (refused with out_of_stock:<id> if there isn't enough).
-- Cancelling puts it back; un-cancelling takes it again. The shop shows "Only N left" at 3 or fewer and "Sold out" at 0.
create or replace function public.take_stock() returns trigger
language plpgsql security definer set search_path = public as $$
declare it jsonb; q int;
begin
  for it in select * from jsonb_array_elements(new.items) loop
    q := greatest(coalesce((it->>'qty')::int, 1), 1);
    update public.products set stock = stock - q, updated_at = now()
      where id = it->>'id' and stock >= q;
    if not found then
      raise exception 'out_of_stock:%', it->>'id' using errcode = 'P0001';
    end if;
  end loop;
  return new;
end $$;
drop trigger if exists orders_take_stock on public.orders;
create trigger orders_take_stock before insert on public.orders
  for each row execute function public.take_stock();

create or replace function public.restock_on_cancel() returns trigger
language plpgsql security definer set search_path = public as $$
declare it jsonb; q int; dir int;
begin
  if new.status = old.status then return new; end if;
  if new.status = 'Cancelled' then dir := 1;
  elsif old.status = 'Cancelled' then dir := -1;
  else return new; end if;
  for it in select * from jsonb_array_elements(new.items) loop
    q := greatest(coalesce((it->>'qty')::int, 1), 1);
    update public.products set stock = greatest(stock + dir * q, 0), updated_at = now() where id = it->>'id';
  end loop;
  return new;
end $$;
drop trigger if exists orders_restock on public.orders;
create trigger orders_restock after update of status on public.orders
  for each row execute function public.restock_on_cancel();

-- trigger functions are not meant to be called directly
revoke execute on function public.handle_new_user(), public.take_stock(), public.restock_on_cancel() from public, anon, authenticated;

-- ===== Product photos (uploaded from the admin page): public to view =====
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('product-photos', 'product-photos', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set public = true, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

-- ===== Payments provider + quick restock (admin "+ Add stock") =====
alter table public.orders add column if not exists provider text;
create or replace function public.add_stock(pid text, n integer) returns integer
language plpgsql security definer set search_path = public as $$
declare s integer;
begin
  update public.products set stock = greatest(stock + n, 0), updated_at = now() where id = pid returning stock into s;
  if s is null then raise exception 'not_found:%', pid using errcode = 'P0002'; end if;
  return s;
end $$;
revoke execute on function public.add_stock(text, integer) from public, anon, authenticated;
grant execute on function public.add_stock(text, integer) to service_role;
