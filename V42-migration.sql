-- Run in Supabase SQL Editor. Existing duplicate IDs must be resolved manually.
begin;
alter table public.videos add column if not exists youtube_published_at timestamptz;
alter table public.videos add column if not exists thumbnail_url text;
create unique index if not exists videos_youtube_id_v42_unique on public.videos(youtube_id);
commit;
