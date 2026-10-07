-- Multi-quality renditions for the player's playback quality setting.
-- Shape: { "480": "<r2-url>", "720": "<r2-url>", "1080": "<r2-url>" }
-- Written by the video-watermark worker (new uploads) or scripts/make_renditions.js (backfill).
-- Null/absent = only the original rendition exists (player falls back to video_url).

ALTER TABLE public.videos ADD COLUMN IF NOT EXISTS renditions jsonb;

COMMENT ON COLUMN public.videos.renditions IS
  'Pre-transcoded progressive mp4 renditions keyed by height (480/720/1080).';
