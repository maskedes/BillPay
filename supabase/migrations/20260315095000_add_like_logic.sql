-- 1. Handle Like Notifications and Like Count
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
        UPDATE public.videos SET likes_count = likes_count - 1 WHERE id = OLD.video_id;
        -- Optional: Remove notification if unliked
        DELETE FROM public.notifications 
        WHERE user_id = (SELECT user_id FROM public.videos WHERE id = OLD.video_id)
          AND actor_id = OLD.user_id 
          AND type = 'like' 
          AND video_id = OLD.video_id;
    END IF;
    RETURN NULL;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_video_like ON public.likes;
CREATE TRIGGER on_video_like
AFTER INSERT OR DELETE ON public.likes
FOR EACH ROW EXECUTE FUNCTION public.handle_video_like();

-- 2. Update RLS for likes
ALTER TABLE public.likes ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Anyone can see likes" ON public.likes;
CREATE POLICY "Anyone can see likes" ON public.likes FOR SELECT USING (true);

DROP POLICY IF EXISTS "Authenticated users can like" ON public.likes;
CREATE POLICY "Authenticated users can like" ON public.likes FOR INSERT WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can unlike" ON public.likes;
CREATE POLICY "Users can unlike" ON public.likes FOR DELETE USING (auth.uid() = user_id);
