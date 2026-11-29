-- Run this in the Supabase SQL Editor once per project.
create table if not exists public.videos (
  video_link text not null,
  duration text not null,
  video_title text not null,
  views bigint not null default 0,
  pornstar text,
  tags text[] not null default '{}',
  preload_image_url text not null,
  date_added timestamptz not null default now()
);

create index if not exists videos_date_added_idx on public.videos (date_added desc);
create index if not exists videos_views_idx on public.videos (views desc);
create index if not exists videos_tags_idx on public.videos using gin (tags);
create index if not exists videos_title_search_idx on public.videos using gin (to_tsvector('english', video_title));

alter table public.videos enable row level security;
create policy "Public video catalog is readable"
on public.videos for select to anon using (true);

-- Optional CSV import mapping:
-- Video Link, Duration, Video Title, Liked By, Tags, Preload Image URL
-- Map Tags to a Postgres text array, e.g. {"Travel","Nature"}.
