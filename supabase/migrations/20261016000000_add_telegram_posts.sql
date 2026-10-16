-- Telegram cross-post dedup/log table for telegram-post edge function.
create table if not exists public.telegram_posts (
  video_id uuid primary key references public.videos (id) on delete cascade,
  message_id bigint,
  posted_at timestamptz not null default now()
);
