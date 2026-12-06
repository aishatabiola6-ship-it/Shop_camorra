-- Skincare routines set by the esthetician after a consultation.
-- One routine per booking. The client's site fetches it with their booking code (kept in their browser).
create table if not exists public.mma_routines (
  code text primary key references public.mma_bookings(code) on delete cascade,
  steps jsonb not null default '[]'::jsonb,   -- [{kind, name, pid, am, pm, note}]
  note text,
  updated_at timestamptz not null default now()
);
alter table public.mma_routines enable row level security;   -- the website never reads this table directly
grant select, insert, update, delete on public.mma_routines to authenticated;   -- RLS below lets only admins through
drop policy if exists "admins manage routines" on public.mma_routines;
create policy "admins manage routines" on public.mma_routines for all using (public.mma_is_admin()) with check (public.mma_is_admin());

-- The client's routine, only for a real, paid booking code.
create or replace function public.mma_get_routine(p_code text)
returns json language sql stable security definer set search_path = public as $$
  select json_build_object('steps', r.steps, 'note', r.note, 'updated_at', r.updated_at)
  from public.mma_routines r join public.mma_bookings b on b.code = r.code
  where r.code = upper(trim(coalesce(p_code, ''))) and b.paid and b.status <> 'cancelled';
$$;
revoke all on function public.mma_get_routine(text) from public;
grant execute on function public.mma_get_routine(text) to anon, authenticated;
