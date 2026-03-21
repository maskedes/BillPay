-- 1. Create Comments Table
CREATE TABLE IF NOT EXISTS public.comments (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    video_id UUID REFERENCES public.videos(id) ON DELETE CASCADE NOT NULL,
    user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
    content TEXT NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 2. Enable Realtime for comments
ALTER PUBLICATION supabase_realtime ADD TABLE public.comments;

-- 3. Security: Enable RLS
ALTER TABLE public.comments ENABLE ROW LEVEL SECURITY;

-- 4. Policies
DROP POLICY IF EXISTS "Comments viewable by everyone" ON public.comments;
CREATE POLICY "Comments viewable by everyone" ON public.comments FOR SELECT USING (true);

DROP POLICY IF EXISTS "Auth users can post comments" ON public.comments;
CREATE POLICY "Auth users can post comments" ON public.comments FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can delete own comments" ON public.comments;
CREATE POLICY "Users can delete own comments" ON public.comments FOR DELETE TO authenticated USING (auth.uid() = user_id);

-- 5. Trigger to handle comment counts and notifications
CREATE OR REPLACE FUNCTION public.handle_video_comment()
RETURNS TRIGGER AS $$
DECLARE owner_id UUID;
BEGIN
    IF (TG_OP = 'INSERT') THEN
        -- Increment count
        UPDATE public.videos SET comments_count = comments_count + 1 WHERE id = NEW.video_id;
        
        -- Get video owner
        SELECT user_id INTO owner_id FROM public.videos WHERE id = NEW.video_id;
        
        -- Notify owner (if not own video)
        IF NEW.user_id != owner_id THEN
            INSERT INTO public.notifications (user_id, actor_id, type, video_id)
            VALUES (owner_id, NEW.user_id, 'comment', NEW.video_id);
        END IF;
        
    ELSIF (TG_OP = 'DELETE') THEN
        UPDATE public.videos SET comments_count = GREATEST(0, comments_count - 1) WHERE id = OLD.video_id;
    END IF;
    RETURN NULL;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_video_comment ON public.comments;
CREATE TRIGGER on_video_comment
AFTER INSERT OR DELETE ON public.comments
FOR EACH ROW EXECUTE FUNCTION public.handle_video_comment();

-- Grant permissions
GRANT SELECT, INSERT, DELETE ON public.comments TO anon, authenticated;
