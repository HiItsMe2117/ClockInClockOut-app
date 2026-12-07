-- ClockIn database. Paste this whole file into Supabase > SQL Editor > New query, then Run.
-- Safe to run more than once.
--
-- Privacy: row-level security is on for both tables, and every policy is "only rows where
-- user_id is the signed-in user". Nobody (coworkers, the boss, someone with the app's public key)
-- can read or change another person's places or times through the app or the API.

create table if not exists public.places (
  id          uuid primary key,
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name        text not null check (char_length(name) between 1 and 60),
  lat         double precision not null check (lat between -90 and 90),
  lng         double precision not null check (lng between -180 and 180),
  radius      integer not null default 150 check (radius between 50 and 2000),
  is_clock    boolean not null default false,
  deleted     boolean not null default false,
  updated_at  timestamptz not null default now()
);

create table if not exists public.punches (
  id          uuid primary key,
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  place_id    uuid not null references public.places (id) on delete cascade,
  type        text not null check (type in ('arrive', 'leave', 'in', 'out')),
  at          timestamptz not null,
  source      text not null check (source in ('auto', 'manual')),
  deleted     boolean not null default false,
  updated_at  timestamptz not null default now()
);

create index if not exists places_user_idx  on public.places (user_id);
create index if not exists punches_user_idx on public.punches (user_id, at);

alter table public.places  enable row level security;
alter table public.punches enable row level security;

drop policy if exists "own places"  on public.places;
drop policy if exists "own punches" on public.punches;

create policy "own places" on public.places
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "own punches" on public.punches
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- Signed-out visitors get nothing.
revoke all on public.places, public.punches from anon;
