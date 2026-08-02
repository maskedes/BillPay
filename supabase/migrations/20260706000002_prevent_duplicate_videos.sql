-- Prevent duplicate video entries by adding a unique constraint on video_url
-- This stops the StorageSync race condition from creating duplicate rows

-- First clean up any remaining duplicates (keep the oldest row for each URL)
DELETE FROM public.videos a
USING public.videos b
WHERE a.id > b.id AND a.video_url = b.video_url;

-- Add unique constraint (will fail if duplicates still exist)
ALTER TABLE public.videos ADD CONSTRAINT videos_video_url_key UNIQUE (video_url);
