-- 1. Redefine the like trigger to prevent negative like counts
CREATE OR REPLACE FUNCTION public.handle_video_like()
RETURNS TRIGGER AS $$
DECLARE owner_id UUID;
BEGIN
    -- Increment like count
    IF (TG_OP = 'INSERT') THEN
        UPDATE public.videos SET likes_count = likes_count + 1 WHERE id = NEW.video_id;
        
        -- Get owner ID
        SELECT user_id INTO owner_id FROM public.videos WHERE id = NEW.video_id;
        
        -- Create notification (if not liking own video)
        IF NEW.user_id != owner_id THEN
            INSERT INTO public.notifications (user_id, actor_id, type, video_id)
            VALUES (owner_id, NEW.user_id, 'like', NEW.video_id);
        END IF;
    ELSIF (TG_OP = 'DELETE') THEN
        -- Safely decrement (prevent going below 0) using GREATEST
        UPDATE public.videos SET likes_count = GREATEST(0, likes_count - 1) WHERE id = OLD.video_id;
        
        -- Remove notification if unliked
        DELETE FROM public.notifications 
        WHERE user_id = (SELECT user_id FROM public.videos WHERE id = OLD.video_id)
          AND actor_id = OLD.user_id 
          AND type = 'like' 
          AND video_id = OLD.video_id;
    END IF;
    RETURN NULL;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 2. Ensure existing videos don't secretly have negative likes somehow
UPDATE public.videos SET likes_count = 0 WHERE likes_count < 0;
