-- Kibitz: one row per signed-in player holding their synced data.
-- Run once in the Supabase dashboard: SQL Editor -> New query -> paste -> Run.

create table if not exists public.kibitz_data (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  profile jsonb not null default '{}'::jsonb,
  stats jsonb not null default '{}'::jsonb,
  mistakes jsonb not null default '[]'::jsonb,
  insights jsonb not null default '[]'::jsonb,
  training jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

-- Added later: weakness/skill history and puzzle training. Safe to run on an existing table.
alter table public.kibitz_data add column if not exists insights jsonb not null default '[]'::jsonb;
alter table public.kibitz_data add column if not exists training jsonb not null default '{}'::jsonb;

-- Row level security: every player can only see and change their own row.
alter table public.kibitz_data enable row level security;

create policy "Players read their own data"
  on public.kibitz_data for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "Players add their own data"
  on public.kibitz_data for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Players update their own data"
  on public.kibitz_data for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- Signed-out visitors get nothing; signed-in players get exactly what the policies allow.
revoke all on public.kibitz_data from anon;
grant select, insert, update on public.kibitz_data to authenticated;
