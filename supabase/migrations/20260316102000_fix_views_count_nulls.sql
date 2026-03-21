-- Ensure all videos have at least 0 views (not null)
UPDATE public.videos SET views_count = 0 WHERE views_count IS NULL;

-- Harden the view tracking trigger to handle potential nulls during increment
CREATE OR REPLACE FUNCTION public.handle_video_view_notification()
RETURNS TRIGGER AS $$
DECLARE 
    owner_id UUID;
BEGIN
    -- Increment the views_count safely (using COALESCE to avoid NULL + 1)
    UPDATE public.videos 
    SET views_count = COALESCE(views_count, 0) + 1 
    WHERE id = NEW.video_id;

    -- Get owner ID
    SELECT user_id INTO owner_id FROM public.videos WHERE id = NEW.video_id;

    -- Create notification (if the viewer is logged in and not the owner)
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
