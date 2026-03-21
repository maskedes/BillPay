-- Add extra metadata columns to videos table
ALTER TABLE public.videos ADD COLUMN IF NOT EXISTS tags TEXT;
ALTER TABLE public.videos ADD COLUMN IF NOT EXISTS subtags TEXT;
ALTER TABLE public.videos ADD COLUMN IF NOT EXISTS coplayer TEXT;
