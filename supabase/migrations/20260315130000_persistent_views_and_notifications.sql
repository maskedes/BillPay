-- 1. Clean up existing duplicate views for logged-in users to allow constraint creation
DELETE FROM public.video_views a
USING public.video_views b
WHERE a.id > b.id
  AND a.video_id = b.video_id
  AND a.viewer_id = b.viewer_id
  AND a.viewer_id IS NOT NULL;

-- 2. Add unique constraint to ensure one view per registered user per video
ALTER TABLE public.video_views DROP CONSTRAINT IF EXISTS unique_user_video_view;
ALTER TABLE public.video_views ADD CONSTRAINT unique_user_video_view UNIQUE (video_id, viewer_id);

-- 3. Update the trigger function to both increment the count and notify the creator
CREATE OR REPLACE FUNCTION public.handle_video_view_notification()
RETURNS TRIGGER AS $$
DECLARE 
    owner_id UUID;
BEGIN
    -- Increment the views_count on the videos table
    UPDATE public.videos SET views_count = views_count + 1 WHERE id = NEW.video_id;

    -- Get owner ID
    SELECT user_id INTO owner_id FROM public.videos WHERE id = NEW.video_id;

    -- Create notification (if the viewer is logged in and not the owner)
    IF NEW.viewer_id IS NOT NULL AND NEW.viewer_id != owner_id THEN
        -- The unique constraint already prevents duplicate view entries, 
        -- but we still check for notification existence to be safe.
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

-- 4. Ensure the trigger is attached to video_views
DROP TRIGGER IF EXISTS on_video_view_notification ON public.video_views;
CREATE TRIGGER on_video_view_notification
AFTER INSERT ON public.video_views
FOR EACH ROW EXECUTE FUNCTION public.handle_video_view_notification();

-- 5. Grant necessary permissions
GRANT SELECT, INSERT ON public.video_views TO anon, authenticated;
GRANT UPDATE(views_count) ON public.videos TO authenticated, anon;
