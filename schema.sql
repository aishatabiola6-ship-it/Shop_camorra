-- Bloom database setup. Paste into Supabase → SQL Editor → New query, then Run.

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  name text,
  goal text check (goal in ('track', 'conceive', 'avoid', 'understand')),
  birth_year int check (birth_year between 1900 and 2100),
  regularity text check (regularity in ('regular', 'irregular', 'unsure')),
  birth_control text,
  conditions text[] not null default '{}',
  last_period_start date,
  cycle_len int not null default 28 check (cycle_len between 18 and 50),
  period_len int not null default 5 check (period_len between 1 and 12),
  reminders jsonb not null default '{}'::jsonb,
  theme text not null default 'auto',
  onboarded boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.day_logs (
  user_id uuid not null references auth.users (id) on delete cascade,
  day date not null,
  flow text check (flow in ('spotting', 'light', 'medium', 'heavy')),
  symptoms text[] not null default '{}',
  mood text,
  note text check (char_length(note) <= 2000),
  updated_at timestamptz not null default now(),
  primary key (user_id, day)
);

alter table public.profiles enable row level security;
alter table public.day_logs enable row level security;

-- Fertility signs on each logged day
alter table public.day_logs
  add column if not exists bbt numeric(4,2) check (bbt between 34 and 40),
  add column if not exists mucus text check (mucus in ('dry', 'sticky', 'creamy', 'watery', 'eggwhite')),
  add column if not exists lh text check (lh in ('negative', 'positive')),
  add column if not exists sex text check (sex in ('protected', 'unprotected')),
  add column if not exists preg_test text check (preg_test in ('negative', 'positive'));
-- Temperature unit preference
alter table public.profiles
  add column if not exists temp_unit text not null default 'C' check (temp_unit in ('C', 'F'));

-- Each person can only see and change their own rows.
drop policy if exists "own profile" on public.profiles;
create policy "own profile" on public.profiles
  for all using (auth.uid() = id) with check (auth.uid() = id);

drop policy if exists "own day logs" on public.day_logs;
create policy "own day logs" on public.day_logs
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Signed-in people may read and write these tables; the policies above limit them to their own rows.
grant usage on schema public to authenticated;
grant select, insert, update, delete on public.profiles, public.day_logs to authenticated;
revoke all on public.profiles, public.day_logs from anon;

-- Lets a signed-in person delete their own account (and, by cascade, all their data).
create or replace function public.delete_my_account()
returns void
language sql
security definer
set search_path = public
as $$
  delete from auth.users where id = auth.uid();
$$;
revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;


-- Push notifications: one row per phone/browser that allowed notifications
create table if not exists public.push_subscriptions (
  endpoint text primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  p256dh text not null,
  auth text not null,
  tz text not null default 'Africa/Lagos',
  created_at timestamptz not null default now()
);
alter table public.push_subscriptions enable row level security;
drop policy if exists "own push subscriptions" on public.push_subscriptions;
create policy "own push subscriptions" on public.push_subscriptions
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
grant select, insert, update, delete on public.push_subscriptions to authenticated;
revoke all on public.push_subscriptions from anon;

-- Which reminders were already sent, so nobody gets the same one twice
create table if not exists public.notifications_sent (
  user_id uuid not null references auth.users (id) on delete cascade,
  kind text not null,
  for_date date not null,
  sent_at timestamptz not null default now(),
  primary key (user_id, kind, for_date)
);
alter table public.notifications_sent enable row level security;
revoke all on public.notifications_sent from anon, authenticated;

create extension if not exists pg_net;
create extension if not exists pg_cron;

-- The hourly schedule is created separately (it contains a secret):
--   select cron.schedule('bloom-reminders-hourly', '2 * * * *', $$ select net.http_post(
--     url := 'https://<project>.supabase.co/functions/v1/bloom-reminders',
--     headers := jsonb_build_object('Content-Type','application/json','x-cron-secret','<CRON_SECRET>'),
--     body := '{}'::jsonb) $$);
-- A phone's notification address belongs to whoever is signed in on it now.
-- Runs with owner rights so it can move the address from a previous account on the same phone.
create or replace function public.claim_push_subscription(p_endpoint text, p_p256dh text, p_auth text, p_tz text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  insert into public.push_subscriptions (endpoint, user_id, p256dh, auth, tz)
  values (p_endpoint, auth.uid(), p_p256dh, p_auth, coalesce(nullif(p_tz, ''), 'Africa/Lagos'))
  on conflict (endpoint) do update set user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth, tz = excluded.tz, created_at = now();
end $$;
revoke all on function public.claim_push_subscription(text, text, text, text) from public, anon;
grant execute on function public.claim_push_subscription(text, text, text, text) to authenticated;

-- The reminders function runs as service_role and needs table access
grant select, insert, update, delete on public.profiles, public.day_logs, public.push_subscriptions, public.notifications_sent to service_role;
-- Bloom admin: who may open the admin page
create table if not exists public.bloom_admins (email text primary key);
alter table public.bloom_admins enable row level security;
revoke all on public.bloom_admins from anon, authenticated;
insert into public.bloom_admins (email) values ('aishatabiola6@gmail.com') on conflict do nothing;

create or replace function public.bloom_is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.bloom_admins where lower(email) = lower(coalesce(auth.jwt() ->> 'email', '')));
$$;

-- Totals and a tester list for the admin page. No cycle or health entries are returned.
create or replace function public.bloom_admin_overview() returns json
language plpgsql stable security definer set search_path = public as $$
declare result json;
begin
  if not public.bloom_is_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  select json_build_object(
    'generated_at', now(),
    'totals', json_build_object(
      'accounts', (select count(*) from public.profiles),
      'finished_setup', (select count(*) from public.profiles where onboarded),
      'new_7d', (select count(*) from auth.users u join public.profiles p on p.id = u.id where u.created_at > now() - interval '7 days'),
      'active_7d', (select count(distinct p.id) from public.profiles p join auth.users u on u.id = p.id
                    where u.last_sign_in_at > now() - interval '7 days'
                       or exists (select 1 from public.day_logs d where d.user_id = p.id and d.updated_at > now() - interval '7 days')),
      'notifications_on', (select count(distinct user_id) from public.push_subscriptions),
      'days_logged', (select count(*) from public.day_logs)),
    'goals', (select coalesce(json_object_agg(g, n), '{}'::json) from (select coalesce(goal, 'not set') as g, count(*) as n from public.profiles group by 1) x),
    'signups', (select json_agg(json_build_object('day', d::date, 'n',
                  (select count(*) from auth.users u join public.profiles p on p.id = u.id where (u.created_at at time zone 'Africa/Lagos')::date = d::date)) order by d)
                from generate_series((now() at time zone 'Africa/Lagos')::date - 13, (now() at time zone 'Africa/Lagos')::date, interval '1 day') d),
    'people', (select coalesce(json_agg(row_to_json(t) order by t.joined desc), '[]'::json) from (
        select p.name, u.email, u.created_at as joined,
               greatest(u.last_sign_in_at, (select max(d.updated_at) from public.day_logs d where d.user_id = p.id)) as last_active,
               p.onboarded as finished_setup,
               (select count(*) from public.day_logs d where d.user_id = p.id) as days_logged,
               exists (select 1 from public.push_subscriptions s where s.user_id = p.id) as notifications_on
        from public.profiles p join auth.users u on u.id = p.id) t)
  ) into result;
  return result;
end $$;
revoke all on function public.bloom_admin_overview() from public, anon;
grant execute on function public.bloom_admin_overview() to authenticated;
revoke all on function public.bloom_is_admin() from public, anon;
grant execute on function public.bloom_is_admin() to authenticated;
