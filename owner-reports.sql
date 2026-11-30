create schema if not exists owner_reports;
revoke all on schema owner_reports from public, anon, authenticated;

create or replace view owner_reports.bloom_summary as
select
  (select count(*) from auth.users)                                                  as total_accounts,
  (select count(*) from auth.users where created_at > now() - interval '7 days')     as new_this_week,
  (select count(*) from public.profiles where onboarded)                             as finished_setup,
  (select count(distinct user_id) from public.day_logs where updated_at > now() - interval '30 days') as active_last_30_days,
  (select count(*) from public.profiles where goal = 'track')                        as goal_track_period,
  (select count(*) from public.profiles where goal = 'conceive')                     as goal_get_pregnant,
  (select count(*) from public.profiles where goal = 'avoid')                        as goal_avoid_pregnancy,
  (select count(*) from public.profiles where goal = 'understand')                   as goal_understand_body,
  (select round(avg(cycle_len), 1) from public.profiles where onboarded)             as avg_cycle_length,
  (select count(*) from public.day_logs)                                             as total_days_logged;

create or replace view owner_reports.signups_by_day as
select (created_at at time zone 'Africa/Lagos')::date as day, count(*) as new_accounts
from auth.users group by 1 order by 1 desc;

revoke all on all tables in schema owner_reports from public, anon, authenticated;
