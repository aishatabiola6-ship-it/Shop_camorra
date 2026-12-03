-- Mma Skin Studio, part 2: two studios, welcome sign-ups with an email code, Flutterwave payments.
-- Run after schema.sql. Safe to run again.

-- ===== Settings =====
alter table public.mma_settings add column if not exists welcome_value int not null default 5000;  -- welcome code: naira off the first order
alter table public.mma_settings add column if not exists pay_live boolean not null default false;  -- false = demo (payments count as paid); true = Flutterwave must confirm
alter table public.mma_settings add column if not exists flw_public_key text;                      -- Flutterwave PUBLIC key (safe to show); the secret key lives in Supabase secrets

-- ===== Bookings: which studio, payment reference =====
alter table public.mma_bookings add column if not exists place text check (place in ('island','ikeja'));
alter table public.mma_bookings add column if not exists tx_ref text unique;
alter table public.mma_bookings add column if not exists paid_at timestamptz;
alter table public.mma_bookings drop constraint if exists mma_bookings_pay_check;
alter table public.mma_bookings add constraint mma_bookings_pay_check check (pay in ('card','transfer','flutterwave'));

alter table public.mma_orders add column if not exists tx_ref text unique;
alter table public.mma_orders add column if not exists paid_at timestamptz;
alter table public.mma_orders drop constraint if exists mma_orders_pay_check;
alter table public.mma_orders add constraint mma_orders_pay_check check (pay in ('card','transfer','flutterwave'));

-- ===== Welcome sign-ups =====
create table if not exists public.mma_signups (
  email text primary key,
  name text,
  otp_hash text,                 -- the 6-digit email code is stored hashed, never as plain text
  otp_expires timestamptz,
  otp_sent_at timestamptz,
  attempts int not null default 0,
  verified_at timestamptz,
  code text unique,              -- GLOW-XXXX-XXXX welcome code, given after the email code is confirmed
  code_used_at timestamptz,
  code_order text,
  created_at timestamptz not null default now()
);
alter table public.mma_signups enable row level security;
drop policy if exists "admins read signups" on public.mma_signups;
create policy "admins read signups" on public.mma_signups for select using (public.mma_is_admin());
grant select on public.mma_signups to authenticated;

create or replace function public.mma_rand_code(prefix text) returns text language plpgsql as $$
declare alphabet text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; c text := prefix || '-'; i int;
begin
  for i in 1..8 loop
    c := c || substr(alphabet, 1 + floor(random() * 32)::int, 1);
    if i = 4 then c := c || '-'; end if;
  end loop;
  return c;
end $$;

-- Step 1 (called only by the mma-signup edge function, which emails the code)
create or replace function public.mma_signup_start(p_email text, p_name text)
returns json language plpgsql security definer set search_path = public as $$
declare e text := lower(trim(coalesce(p_email,''))); s public.mma_signups; otp text;
begin
  if e !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' or length(e) > 200 then raise exception 'bad_email'; end if;
  select * into s from public.mma_signups where email = e;
  if found and s.otp_sent_at > now() - interval '45 seconds' then raise exception 'wait'; end if;
  otp := lpad((floor(random() * 1000000))::int::text, 6, '0');
  insert into public.mma_signups (email, name, otp_hash, otp_expires, otp_sent_at, attempts)
  values (e, nullif(left(trim(coalesce(p_name,'')), 80), ''), encode(sha256(convert_to(e || ':' || otp, 'UTF8')), 'hex'), now() + interval '15 minutes', now(), 0)
  on conflict (email) do update set name = coalesce(excluded.name, mma_signups.name), otp_hash = excluded.otp_hash,
    otp_expires = excluded.otp_expires, otp_sent_at = excluded.otp_sent_at, attempts = 0;
  return json_build_object('otp', otp);
end $$;

-- Step 2: check the 6-digit code; on success hand out (or re-show) the welcome code
create or replace function public.mma_signup_verify(p_email text, p_otp text)
returns json language plpgsql security definer set search_path = public as $$
declare e text := lower(trim(coalesce(p_email,''))); s public.mma_signups; c text; v int;
begin
  select * into s from public.mma_signups where email = e for update;
  if not found or s.otp_hash is null then raise exception 'no_code'; end if;
  if s.otp_expires < now() then raise exception 'expired'; end if;
  if s.attempts >= 5 then raise exception 'too_many'; end if;
  if s.otp_hash <> encode(sha256(convert_to(e || ':' || trim(coalesce(p_otp,'')), 'UTF8')), 'hex') then
    update public.mma_signups set attempts = attempts + 1 where email = e;
    return json_build_object('error', 'wrong_code', 'left', 4 - s.attempts);   -- returned, not raised, so the failed try is counted
  end if;
  c := s.code;
  if c is null then
    loop c := public.mma_rand_code('GLOW'); exit when not exists (select 1 from public.mma_signups where code = c); end loop;
  end if;
  update public.mma_signups set verified_at = coalesce(verified_at, now()), otp_hash = null, code = c where email = e;
  select welcome_value into v from public.mma_settings where id = 1;
  return json_build_object('code', c, 'value', v, 'name', s.name, 'used', s.code_used_at is not null, 'returning', s.verified_at is not null);
end $$;

-- ===== Book a consultation (now with the studio choice and Flutterwave) =====
drop function if exists public.mma_book(date,int,text,text,text,text,text,text);
create or replace function public.mma_book(p_day date, p_hour int, p_mode text, p_place text, p_name text, p_email text, p_phone text, p_concerns text)
returns json language plpgsql security definer set search_path = public as $$
declare
  s public.mma_settings;
  now_lagos timestamp := (now() at time zone 'Africa/Lagos');
  c text; b public.mma_bookings;
begin
  select * into s from public.mma_settings where id = 1;
  -- an unpaid online booking holds its slot for 30 minutes only
  update public.mma_bookings set status = 'cancelled'
   where pay = 'flutterwave' and not paid and status = 'booked' and created_at < now() - interval '30 minutes';
  if p_hour is null or p_hour < s.first_hour or p_hour > s.last_hour then raise exception 'bad_time'; end if;
  if not (extract(dow from p_day)::int = any (s.open_days)) then raise exception 'closed_day'; end if;
  if exists (select 1 from public.mma_closed_days where day = p_day) then raise exception 'closed_day'; end if;
  if (p_day + make_interval(hours => p_hour)) < now_lagos + interval '1 hour' then raise exception 'too_late'; end if;
  if p_day > now_lagos::date + s.days_ahead then raise exception 'too_far'; end if;
  if p_mode not in ('studio','video','chat') then raise exception 'bad_input'; end if;
  if p_mode = 'studio' and coalesce(p_place,'') not in ('island','ikeja') then raise exception 'bad_place'; end if;
  if length(trim(coalesce(p_name,''))) < 2 or length(regexp_replace(coalesce(p_phone,''), '\D', '', 'g')) < 10 then raise exception 'bad_details'; end if;
  loop c := public.mma_rand_code('MMA'); exit when not exists (select 1 from public.mma_bookings where code = c); end loop;
  begin
    insert into public.mma_bookings (day, hour, mode, place, name, email, phone, concerns, fee, pay, paid, paid_at, code)
    values (p_day, p_hour, p_mode, case when p_mode = 'studio' then p_place end, trim(p_name), nullif(trim(coalesce(p_email,'')),''), trim(p_phone),
            left(p_concerns, 1000), s.fee, 'flutterwave', not s.pay_live, case when not s.pay_live then now() end, c)
    returning * into b;
  exception when unique_violation then
    raise exception 'slot_taken';
  end;
  update public.mma_bookings set tx_ref = 'MMAB-' || replace(b.id::text, '-', '') where id = b.id returning * into b;
  return json_build_object('code', b.code, 'day', b.day, 'hour', b.hour, 'mode', b.mode, 'place', b.place, 'fee', b.fee,
                           'paid', b.paid, 'code_value', s.code_value, 'tx_ref', b.tx_ref);
end $$;

create or replace function public.mma_taken_slots(d1 date, d2 date)
returns table(day date, hour int) language sql stable security definer set search_path = public as $$
  select b.day, b.hour from public.mma_bookings b
  where b.status <> 'cancelled' and b.day between d1 and least(d2, d1 + 90)
    and not (b.pay = 'flutterwave' and not b.paid and b.created_at < now() - interval '30 minutes');
$$;

-- ===== Codes at checkout: consultation codes (MMA-…) and welcome codes (GLOW-…) =====
create or replace function public.mma_check_code(p_code text)
returns json language plpgsql stable security definer set search_path = public as $$
declare c text := upper(trim(coalesce(p_code,''))); b public.mma_bookings; w public.mma_signups; st public.mma_settings;
begin
  select * into st from public.mma_settings where id = 1;
  if c like 'GLOW-%' then
    select * into w from public.mma_signups where code = c;
    if not found then return json_build_object('ok', false, 'why', 'invalid'); end if;
    if w.code_used_at is not null then return json_build_object('ok', false, 'why', 'used'); end if;
    return json_build_object('ok', true, 'value', st.welcome_value, 'kind', 'welcome');
  end if;
  select * into b from public.mma_bookings where code = c;
  if not found or b.status = 'cancelled' then return json_build_object('ok', false, 'why', 'invalid'); end if;
  if b.code_used_at is not null then return json_build_object('ok', false, 'why', 'used'); end if;
  if not b.paid then return json_build_object('ok', false, 'why', 'unpaid'); end if;
  return json_build_object('ok', true, 'value', st.code_value, 'kind', 'consultation');
end $$;

-- ===== Place an order =====
create or replace function public.mma_place_order(p jsonb)
returns json language plpgsql security definer set search_path = public as $$
declare
  zones jsonb := '{"lagos":3500,"sw":5000,"se":6500,"nc":7000,"n":8500}';
  st public.mma_settings;
  it jsonb; pr public.mma_products; q int;
  sub int := 0; fee int; disc int := 0; v_code text := nullif(upper(trim(coalesce(p->>'code',''))), '');
  b public.mma_bookings; w public.mma_signups; lines jsonb := '[]'; v_no text; v_ref text;
begin
  select * into st from public.mma_settings where id = 1;
  -- online orders left unpaid for 2 hours give their stock (and code) back
  update public.mma_orders set status = 'cancelled'
   where pay = 'flutterwave' and status = 'new' and paid_at is null and created_at < now() - interval '2 hours';
  if jsonb_typeof(p->'items') <> 'array' or jsonb_array_length(p->'items') = 0 then raise exception 'empty_bag'; end if;
  if length(trim(coalesce(p->>'name',''))) < 2 or length(regexp_replace(coalesce(p->>'phone',''), '\D', '', 'g')) < 10 then raise exception 'bad_details'; end if;
  if not (zones ? (p->>'zone')) then raise exception 'bad_state'; end if;
  fee := case p->>'ship' when 'std' then (zones->>(p->>'zone'))::int
                         when 'exp' then case when p->>'zone' = 'lagos' then 6000 end
                         when 'pick' then case when p->>'zone' = 'lagos' then 0 end end;
  if fee is null then raise exception 'bad_delivery'; end if;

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
  v_ref := 'MMAO-' || replace(v_no, 'MMA-', '') || '-' || floor(extract(epoch from now()))::bigint;

  if v_code like 'GLOW-%' then
    select * into w from public.mma_signups where mma_signups.code = v_code for update;
    if not found then raise exception 'code_invalid'; end if;
    if w.code_used_at is not null then raise exception 'code_used'; end if;
    disc := least(st.welcome_value, sub);
    update public.mma_signups set code_used_at = now(), code_order = v_no where email = w.email;
  elsif v_code is not null then
    select * into b from public.mma_bookings where mma_bookings.code = v_code for update;
    if not found or b.status = 'cancelled' then raise exception 'code_invalid'; end if;
    if b.code_used_at is not null then raise exception 'code_used'; end if;
    if not b.paid then raise exception 'code_unpaid'; end if;
    disc := least(st.code_value, sub);
    update public.mma_bookings set code_used_at = now(), code_order = v_no where id = b.id;
  end if;

  insert into public.mma_orders (no, name, email, phone, state, city, address, ship, fee, pay, note, items, sub, disc, code, total, status, tx_ref, paid_at)
  values (v_no, trim(p->>'name'), nullif(trim(coalesce(p->>'email','')),''), trim(p->>'phone'), p->>'state', p->>'city', p->>'address',
          p->>'ship', fee, 'flutterwave', left(p->>'note', 300), lines, sub, disc, v_code, sub - disc + fee,
          case when st.pay_live then 'new' else 'paid' end, v_ref, case when not st.pay_live then now() end);
  return json_build_object('no', v_no, 'sub', sub, 'disc', disc, 'fee', fee, 'total', sub - disc + fee, 'items', lines,
                           'tx_ref', v_ref, 'paid', not st.pay_live);
end $$;

-- ===== Cancelling an order frees whichever code it used =====
create or replace function public.mma_on_order_cancel() returns trigger
language plpgsql security definer set search_path = public as $$
declare it jsonb;
begin
  if new.status = 'cancelled' and old.status <> 'cancelled' then
    for it in select * from jsonb_array_elements(new.items) loop
      update public.mma_products set stock = stock + (it->>'qty')::int where id = it->>'id';
    end loop;
    if new.code is not null then
      update public.mma_bookings set code_used_at = null, code_order = null where code = new.code and code_order = new.no;
      update public.mma_signups set code_used_at = null, code_order = null where code = new.code and code_order = new.no;
    end if;
  end if;
  return new;
end $$;

-- ===== Mark a payment as paid (called only by the mma-pay edge function after Flutterwave confirms) =====
create or replace function public.mma_mark_paid(p_ref text, p_amount numeric, p_currency text)
returns json language plpgsql security definer set search_path = public as $$
declare b public.mma_bookings; o public.mma_orders;
begin
  if upper(coalesce(p_currency,'')) <> 'NGN' then raise exception 'bad_currency'; end if;
  select * into b from public.mma_bookings where tx_ref = p_ref for update;
  if found then
    if p_amount < b.fee then raise exception 'short_payment'; end if;
    -- a payment that arrives after the 30-minute hold: revive the booking only if nobody else has taken the hour since
    update public.mma_bookings set paid = true, paid_at = coalesce(paid_at, now()),
      status = case when status = 'cancelled' and not exists (select 1 from public.mma_bookings x where x.day = b.day and x.hour = b.hour and x.status <> 'cancelled' and x.id <> b.id)
                    then 'booked' else status end where id = b.id;
    return json_build_object('kind', 'booking', 'code', b.code);
  end if;
  select * into o from public.mma_orders where tx_ref = p_ref for update;
  if found then
    if p_amount < o.total then raise exception 'short_payment'; end if;
    update public.mma_orders set paid_at = coalesce(paid_at, now()), status = case when status = 'new' then 'paid' else status end where no = o.no;
    return json_build_object('kind', 'order', 'no', o.no);
  end if;
  raise exception 'unknown_ref';
end $$;

-- ===== Who may call what =====
revoke all on function public.mma_book(date,int,text,text,text,text,text,text) from public;
grant execute on function public.mma_book(date,int,text,text,text,text,text,text) to anon, authenticated;
revoke all on function public.mma_signup_start(text,text) from public, anon, authenticated;
revoke all on function public.mma_signup_verify(text,text) from public, anon, authenticated;
revoke all on function public.mma_mark_paid(text,numeric,text) from public, anon, authenticated;
revoke all on function public.mma_rand_code(text) from public, anon, authenticated;
grant execute on function public.mma_signup_start(text,text) to service_role;
grant execute on function public.mma_signup_verify(text,text) to service_role;
grant execute on function public.mma_mark_paid(text,numeric,text) to service_role;
