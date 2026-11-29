alter table public.videos add column if not exists pornstar text;
alter table public.videos drop column if exists liked_by;
alter table public.videos drop column if exists video_id;
