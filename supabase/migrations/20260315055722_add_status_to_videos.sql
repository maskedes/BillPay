-- Add status column to videos to support drafts
ALTER TABLE public.videos ADD COLUMN IF NOT EXISTS status TEXT DEFAULT 'published';
