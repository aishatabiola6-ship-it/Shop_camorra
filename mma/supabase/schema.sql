-- Mma Skin Studio on Supabase (project "Bloom"). Everything is prefixed mma_ so it never touches Bloom's own tables.
-- Safe to run again.

-- ===== Admins =====
create table if not exists public.mma_admins (user_id uuid primary key references auth.users(id) on delete cascade);
alter table public.mma_admins enable row level security;            -- nobody reads this from the website

create or replace function public.mma_is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.mma_admins where user_id = auth.uid());
$$;

-- ===== Settings: consultation fee, code value, hours =====
create table if not exists public.mma_settings (
  id int primary key default 1 check (id = 1),
  fee int not null default 30000,          -- consultation price (naira)
  code_value int not null default 10000,   -- what the consultation code takes off products
  first_hour int not null default 9,       -- first slot starts 9:00
  last_hour int not null default 16,       -- last slot starts 16:00 (ends 17:00)
  open_days int[] not null default '{1,2,3,4,5,6}',   -- 0 = Sunday … 6 = Saturday
  days_ahead int not null default 45
);
insert into public.mma_settings (id) values (1) on conflict do nothing;
alter table public.mma_settings enable row level security;
drop policy if exists "anyone reads settings" on public.mma_settings;
create policy "anyone reads settings" on public.mma_settings for select using (true);
drop policy if exists "admins edit settings" on public.mma_settings;
create policy "admins edit settings" on public.mma_settings for update using (public.mma_is_admin()) with check (public.mma_is_admin());

-- ===== Products =====
create table if not exists public.mma_products (
  id text primary key,
  name text not null,
  brand text,
  cat text not null,                       -- Cleansers, Toners, Serums, Moisturisers, Sunscreen, Treatments, Sets
  concerns text[] not null default '{}',   -- Acne, Dark spots, Dryness, Oily skin, Sensitive, Anti-ageing
  price int not null check (price >= 0),
  stock int not null default 10 check (stock >= 0),
  size text,
  badge text,
  description text,
  how_to text,
  imgs text[] not null default '{}',
  art jsonb,                               -- placeholder drawing until a photo is added
  sort int not null default 0,
  created_at timestamptz not null default now()
);
alter table public.mma_products add column if not exists options text[] not null default '{}';   -- scents / shades / variants the customer picks from
alter table public.mma_products enable row level security;
drop policy if exists "anyone reads products" on public.mma_products;
create policy "anyone reads products" on public.mma_products for select using (true);
drop policy if exists "admins edit products" on public.mma_products;
create policy "admins edit products" on public.mma_products for all using (public.mma_is_admin()) with check (public.mma_is_admin());

-- ===== Closed days (holidays, training days…) =====
create table if not exists public.mma_closed_days (day date primary key, note text);
alter table public.mma_closed_days enable row level security;
drop policy if exists "anyone reads closed days" on public.mma_closed_days;
create policy "anyone reads closed days" on public.mma_closed_days for select using (true);
drop policy if exists "admins edit closed days" on public.mma_closed_days;
create policy "admins edit closed days" on public.mma_closed_days for all using (public.mma_is_admin()) with check (public.mma_is_admin());

-- ===== Bookings =====
create table if not exists public.mma_bookings (
  id uuid primary key default gen_random_uuid(),
  day date not null,
  hour int not null,
  mode text not null check (mode in ('studio','video','chat')),
  name text not null,
  email text,
  phone text not null,
  concerns text,
  fee int not null,
  pay text not null check (pay in ('card','transfer')),
  paid boolean not null default false,
  code text not null unique,
  code_used_at timestamptz,
  code_order text,
  status text not null default 'booked' check (status in ('booked','done','no-show','cancelled')),
  created_at timestamptz not null default now()
);
-- one booking per hour: a booked slot cannot be taken twice, even by two people clicking at the same moment
create unique index if not exists mma_bookings_one_per_slot on public.mma_bookings (day, hour) where status <> 'cancelled';
alter table public.mma_bookings enable row level security;              -- customers book through mma_book(); only admins read
drop policy if exists "admins read bookings" on public.mma_bookings;
create policy "admins read bookings" on public.mma_bookings for select using (public.mma_is_admin());
drop policy if exists "admins update bookings" on public.mma_bookings;
create policy "admins update bookings" on public.mma_bookings for update using (public.mma_is_admin()) with check (public.mma_is_admin());

-- ===== Orders =====
create table if not exists public.mma_orders (
  no text primary key,
  name text not null, email text, phone text not null,
  state text not null, city text, address text,
  ship text not null, fee int not null, pay text not null, note text,
  items jsonb not null,
  sub int not null, disc int not null default 0, code text, total int not null,
  status text not null default 'new' check (status in ('new','paid','packed','shipped','delivered','cancelled')),
  created_at timestamptz not null default now()
);
alter table public.mma_orders enable row level security;               -- customers order through mma_place_order(); only admins read
drop policy if exists "admins read orders" on public.mma_orders;
create policy "admins read orders" on public.mma_orders for select using (public.mma_is_admin());
drop policy if exists "admins update orders" on public.mma_orders;
create policy "admins update orders" on public.mma_orders for update using (public.mma_is_admin()) with check (public.mma_is_admin());

-- ===== Taken slots: the website sees which hours are gone, never who booked them =====
create or replace function public.mma_taken_slots(d1 date, d2 date)
returns table(day date, hour int) language sql stable security definer set search_path = public as $$
  select b.day, b.hour from public.mma_bookings b
  where b.status <> 'cancelled' and b.day between d1 and least(d2, d1 + 90);
$$;

-- ===== Book a consultation =====
create or replace function public.mma_book(p_day date, p_hour int, p_mode text, p_name text, p_email text, p_phone text, p_concerns text, p_pay text)
returns json language plpgsql security definer set search_path = public as $$
declare
  s public.mma_settings;
  now_lagos timestamp := (now() at time zone 'Africa/Lagos');
  alphabet text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  c text; i int; b public.mma_bookings;
begin
  select * into s from public.mma_settings where id = 1;
  if p_hour is null or p_hour < s.first_hour or p_hour > s.last_hour then raise exception 'bad_time'; end if;
  if not (extract(dow from p_day)::int = any (s.open_days)) then raise exception 'closed_day'; end if;
  if exists (select 1 from public.mma_closed_days where day = p_day) then raise exception 'closed_day'; end if;
  if (p_day + make_interval(hours => p_hour)) < now_lagos + interval '1 hour' then raise exception 'too_late'; end if;
  if p_day > now_lagos::date + s.days_ahead then raise exception 'too_far'; end if;
  if p_mode not in ('studio','video','chat') or p_pay not in ('card','transfer') then raise exception 'bad_input'; end if;
  if length(trim(coalesce(p_name,''))) < 2 or length(regexp_replace(coalesce(p_phone,''), '\D', '', 'g')) < 10 then raise exception 'bad_details'; end if;
  loop                                      -- MMA-XXXX-XXXX: about 1 trillion combinations, so codes can't be guessed
    c := 'MMA-';
    for i in 1..8 loop
      c := c || substr(alphabet, 1 + floor(random() * length(alphabet))::int, 1);
      if i = 4 then c := c || '-'; end if;
    end loop;
    exit when not exists (select 1 from public.mma_bookings where code = c);
  end loop;
  begin
    insert into public.mma_bookings (day, hour, mode, name, email, phone, concerns, fee, pay, paid, code)
    values (p_day, p_hour, p_mode, trim(p_name), nullif(trim(coalesce(p_email,'')),''), trim(p_phone), left(p_concerns, 1000), s.fee, p_pay,
            p_pay = 'card',               -- demo card payment counts as paid; transfers are confirmed in the admin page
            c)
    returning * into b;
  exception when unique_violation then
    raise exception 'slot_taken';
  end;
  return json_build_object('code', b.code, 'day', b.day, 'hour', b.hour, 'mode', b.mode, 'fee', b.fee, 'paid', b.paid, 'code_value', s.code_value);
end $$;

-- ===== Check a code at checkout (does not use it up) =====
create or replace function public.mma_check_code(p_code text)
returns json language plpgsql stable security definer set search_path = public as $$
declare b public.mma_bookings; v int;
begin
  select code_value into v from public.mma_settings where id = 1;
  select * into b from public.mma_bookings where code = upper(trim(p_code));
  if not found or b.status = 'cancelled' then return json_build_object('ok', false, 'why', 'invalid'); end if;
  if b.code_used_at is not null then return json_build_object('ok', false, 'why', 'used'); end if;
  if not b.paid then return json_build_object('ok', false, 'why', 'unpaid'); end if;
  return json_build_object('ok', true, 'value', v);
end $$;

-- ===== Place an order: prices, delivery, stock and the code are all checked here, not in the browser =====
create or replace function public.mma_place_order(p jsonb)
returns json language plpgsql security definer set search_path = public as $$
declare
  zones jsonb := '{"lagos":3500,"sw":5000,"se":6500,"nc":7000,"n":8500}';
  it jsonb; pr public.mma_products; q int;
  sub int := 0; fee int; disc int := 0; v int; v_code text := nullif(upper(trim(coalesce(p->>'code',''))), '');
  b public.mma_bookings; lines jsonb := '[]'; v_no text;
begin
  if jsonb_typeof(p->'items') <> 'array' or jsonb_array_length(p->'items') = 0 then raise exception 'empty_bag'; end if;
  if length(trim(coalesce(p->>'name',''))) < 2 or length(regexp_replace(coalesce(p->>'phone',''), '\D', '', 'g')) < 10 then raise exception 'bad_details'; end if;
  if not (zones ? (p->>'zone')) then raise exception 'bad_state'; end if;
  fee := case p->>'ship' when 'std' then (zones->>(p->>'zone'))::int
                         when 'exp' then case when p->>'zone' = 'lagos' then 6000 end
                         when 'pick' then case when p->>'zone' = 'lagos' then 0 end end;
  if fee is null then raise exception 'bad_delivery'; end if;
  if p->>'pay' not in ('card','transfer') then raise exception 'bad_input'; end if;

  for it in select * from jsonb_array_elements(p->'items') loop
    q := (it->>'qty')::int;
    if q is null or q < 1 or q > 20 then raise exception 'bad_qty'; end if;
    select * into pr from public.mma_products where id = it->>'id' for update;
    if not found then raise exception 'gone:%', it->>'id'; end if;
    if pr.stock < q then raise exception 'out_of_stock:%', pr.id; end if;
    if cardinality(pr.options) > 0 and not (coalesce(it->>'option','') = any (pr.options)) then raise exception 'bad_option:%', pr.id; end if;
    update public.mma_products set stock = stock - q where id = pr.id;
    sub := sub + pr.price * q;
    lines := lines || jsonb_build_object('id', pr.id, 'name', pr.name, 'price', pr.price, 'qty', q,
                                         'option', case when cardinality(pr.options) > 0 then it->>'option' end);
  end loop;

  v_no := 'MMA-' || (10000 + floor(random() * 90000))::int;
  while exists (select 1 from public.mma_orders where mma_orders.no = v_no) loop v_no := 'MMA-' || (10000 + floor(random() * 90000))::int; end loop;

  if v_code is not null then
    select code_value into v from public.mma_settings where id = 1;
    select * into b from public.mma_bookings where mma_bookings.code = v_code for update;
    if not found or b.status = 'cancelled' then raise exception 'code_invalid'; end if;
    if b.code_used_at is not null then raise exception 'code_used'; end if;
    if not b.paid then raise exception 'code_unpaid'; end if;
    disc := least(v, sub);
    update public.mma_bookings set code_used_at = now(), code_order = v_no where id = b.id;
  end if;

  insert into public.mma_orders (no, name, email, phone, state, city, address, ship, fee, pay, note, items, sub, disc, code, total)
  values (v_no, trim(p->>'name'), nullif(trim(coalesce(p->>'email','')),''), trim(p->>'phone'), p->>'state', p->>'city', p->>'address',
          p->>'ship', fee, p->>'pay', left(p->>'note', 300), lines, sub, disc, v_code, sub - disc + fee);
  return json_build_object('no', v_no, 'sub', sub, 'disc', disc, 'fee', fee, 'total', sub - disc + fee, 'items', lines);
end $$;

-- ===== Cancelling an order puts stock back and frees its code =====
create or replace function public.mma_on_order_cancel() returns trigger
language plpgsql security definer set search_path = public as $$
declare it jsonb;
begin
  if new.status = 'cancelled' and old.status <> 'cancelled' then
    for it in select * from jsonb_array_elements(new.items) loop
      update public.mma_products set stock = stock + (it->>'qty')::int where id = it->>'id';
    end loop;
    if new.code is not null then update public.mma_bookings set code_used_at = null, code_order = null where code = new.code and code_order = new.no; end if;
  end if;
  return new;
end $$;
drop trigger if exists mma_orders_cancel on public.mma_orders;
create trigger mma_orders_cancel after update of status on public.mma_orders for each row execute function public.mma_on_order_cancel();

-- ===== Who may call what =====
revoke all on function public.mma_book(date,int,text,text,text,text,text,text) from public;
revoke all on function public.mma_place_order(jsonb) from public;
revoke all on function public.mma_check_code(text) from public;
revoke all on function public.mma_taken_slots(date,date) from public;
grant execute on function public.mma_book(date,int,text,text,text,text,text,text) to anon, authenticated;
grant execute on function public.mma_place_order(jsonb) to anon, authenticated;
grant execute on function public.mma_check_code(text) to anon, authenticated;
grant execute on function public.mma_taken_slots(date,date) to anon, authenticated;
grant execute on function public.mma_is_admin() to anon, authenticated;

-- Table permissions (this project doesn't grant them by default; row-level security above still decides which rows)
grant select on public.mma_products, public.mma_closed_days, public.mma_settings to anon, authenticated;
grant insert, update, delete on public.mma_products, public.mma_closed_days to authenticated;
grant update on public.mma_settings to authenticated;
grant select, update on public.mma_bookings, public.mma_orders to authenticated;

-- ===== Product photos: public bucket, admins upload =====
insert into storage.buckets (id, name, public) values ('mma-photos', 'mma-photos', true) on conflict (id) do nothing;
drop policy if exists "mma admins upload photos" on storage.objects;
create policy "mma admins upload photos" on storage.objects for insert to authenticated with check (bucket_id = 'mma-photos' and public.mma_is_admin());
drop policy if exists "mma admins change photos" on storage.objects;
create policy "mma admins change photos" on storage.objects for update to authenticated using (bucket_id = 'mma-photos' and public.mma_is_admin());
drop policy if exists "mma admins delete photos" on storage.objects;
create policy "mma admins delete photos" on storage.objects for delete to authenticated using (bucket_id = 'mma-photos' and public.mma_is_admin());
