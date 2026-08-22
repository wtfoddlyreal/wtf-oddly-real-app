-- WTF Oddly Real V3: persistent profiles + streaks
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text not null unique,
  current_streak integer not null default 0,
  best_streak integer not null default 0,
  last_checkin date,
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

-- The app server uses the Supabase service role key for profile reads/writes.
-- No client-side policy is required for this V3 server-side flow.

create index if not exists profiles_username_idx on public.profiles(username);
