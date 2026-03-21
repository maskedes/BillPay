-- Add premium status to profiles and videos

-- 1. Profiles: is_premium (to track if the user is a subscriber)
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS is_premium BOOLEAN DEFAULT FALSE;

-- 2. Videos: is_premium (to track if the video requires a subscription)
ALTER TABLE public.videos ADD COLUMN IF NOT EXISTS is_premium BOOLEAN DEFAULT FALSE;

-- 3. Update existing policies or add new ones?
-- We want everyone to see the metadata (title, thumb) but maybe not play the video if it's premium.
-- However, for the simplest "be watched by premium users only", 
-- we can let the frontend handle the "Video Restricted" UI.

-- Let's add a check constraint or just ensure the columns are there.
