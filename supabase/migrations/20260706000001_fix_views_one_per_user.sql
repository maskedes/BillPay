-- Fix view tracking to enforce one view per user (authenticated + anonymous)
-- Authenticated users: unique on (video_id, viewer_id)
-- Anonymous users: unique on (video_id, session_id)

-- 1. Add session_id column for anonymous user tracking
ALTER TABLE public.video_views ADD COLUMN IF NOT EXISTS session_id TEXT;

-- 2. Clean up duplicate views for authenticated users (keep only the first)
DELETE FROM public.video_views a
USING public.video_views b
WHERE a.id > b.id
  AND a.video_id = b.video_id
  AND a.viewer_id = b.viewer_id
  AND a.viewer_id IS NOT NULL;

-- 3. Clean up duplicate views for anonymous users (same session_id)
DELETE FROM public.video_views a
USING public.video_views b
WHERE a.id > b.id
  AND a.video_id = b.video_id
  AND a.session_id = b.session_id
  AND a.session_id IS NOT NULL;

-- 4. Drop the old unique constraint (which doesn't work for NULL viewer_ids)
ALTER TABLE public.video_views DROP CONSTRAINT IF EXISTS unique_user_video_view;

-- 5. Create partial unique indexes for both authenticated and anonymous users
DROP INDEX IF EXISTS video_views_unique_auth;
CREATE UNIQUE INDEX video_views_unique_auth 
  ON public.video_views (video_id, viewer_id) 
  WHERE viewer_id IS NOT NULL;

DROP INDEX IF EXISTS video_views_unique_anon;
CREATE UNIQUE INDEX video_views_unique_anon 
  ON public.video_views (video_id, session_id) 
  WHERE viewer_id IS NULL AND session_id IS NOT NULL;

-- 6. Update trigger function to handle both viewer types and sync views_count
CREATE OR REPLACE FUNCTION public.handle_video_view_notification()
RETURNS TRIGGER AS $$
DECLARE 
    owner_id UUID;
BEGIN
    -- Get video owner
    SELECT user_id INTO owner_id FROM public.videos WHERE id = NEW.video_id;
    
    -- Sync views_count to actual count (safer than increment to avoid drift)
    UPDATE public.videos 
    SET views_count = (SELECT COUNT(*) FROM public.video_views WHERE video_id = NEW.video_id)
    WHERE id = NEW.video_id;

    -- Create notification only for authenticated viewers who are not the owner
    IF NEW.viewer_id IS NOT NULL AND NEW.viewer_id != owner_id THEN
        IF NOT EXISTS (
            SELECT 1 FROM public.notifications 
            WHERE user_id = owner_id 
              AND actor_id = NEW.viewer_id 
              AND type = 'view' 
              AND video_id = NEW.video_id
        ) THEN
            INSERT INTO public.notifications (user_id, actor_id, type, video_id)
            VALUES (owner_id, NEW.viewer_id, 'view', NEW.video_id);
        END IF;
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 7. Recalculate all views_count from actual data
UPDATE public.videos 
SET views_count = (SELECT COUNT(*) FROM public.video_views WHERE video_id = videos.id);

-- 8. Grant necessary permissions
GRANT INSERT (video_id, viewer_id, session_id) ON public.video_views TO anon, authenticated;
GRANT SELECT ON public.video_views TO anon, authenticated;
GRANT UPDATE(views_count) ON public.videos TO authenticated, anon;
