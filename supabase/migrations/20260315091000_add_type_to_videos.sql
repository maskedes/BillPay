-- Add type column to videos table if it doesn't exist
ALTER TABLE public.videos ADD COLUMN IF NOT EXISTS type TEXT DEFAULT 'video' CHECK (type IN ('video', 'image', 'account'));

-- Update existing records to have 'video' type
UPDATE public.videos SET type = 'video' WHERE type IS NULL;
