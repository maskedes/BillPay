-- Verify and ensure likes table has unique constraint (one like per user per video)
-- This enforces the "one like per user per video" rule at the database level

-- 1. Ensure the unique constraint exists
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint 
        WHERE conname = 'likes_user_id_video_id_key' 
        AND conrelid = 'public.likes'::regclass
    ) THEN
        ALTER TABLE public.likes ADD CONSTRAINT likes_user_id_video_id_key UNIQUE (user_id, video_id);
    END IF;
END $$;

-- 2. Ensure the trigger function exists and is up-to-date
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
        -- Safely decrement (prevent going below 0)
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

-- 3. Ensure the trigger exists on the likes table
DROP TRIGGER IF EXISTS on_video_like ON public.likes;
CREATE TRIGGER on_video_like
AFTER INSERT OR DELETE ON public.likes
FOR EACH ROW EXECUTE FUNCTION public.handle_video_like();

-- 4. Fix any incorrect like counts (should match actual likes count)
UPDATE public.videos v
SET likes_count = COALESCE(
    (SELECT COUNT(*) FROM public.likes l WHERE l.video_id = v.id),
    0
)
WHERE v.likes_count != COALESCE(
    (SELECT COUNT(*) FROM public.likes l WHERE l.video_id = v.id),
    0
);

-- 5. Ensure RLS policies are correct
ALTER TABLE public.likes ENABLE ROW LEVEL SECURITY;

-- Drop existing policies to recreate them cleanly
DROP POLICY IF EXISTS "Anyone can see likes" ON public.likes;
DROP POLICY IF EXISTS "Anyone can view likes" ON public.likes;
DROP POLICY IF EXISTS "Authenticated users can like" ON public.likes;
DROP POLICY IF EXISTS "Auth users can like" ON public.likes;
DROP POLICY IF EXISTS "Users can unlike" ON public.likes;

-- Recreate policies
CREATE POLICY "Anyone can view likes" ON public.likes 
    FOR SELECT USING (true);

CREATE POLICY "Auth users can like" ON public.likes 
    FOR INSERT TO authenticated 
    WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can unlike" ON public.likes 
    FOR DELETE TO authenticated 
    USING (auth.uid() = user_id);

-- 6. Clean up any duplicate likes that might have slipped through
DELETE FROM public.likes l1
WHERE l1.ctid <> (
    SELECT min(l2.ctid)
    FROM public.likes l2
    WHERE l2.user_id = l1.user_id AND l2.video_id = l1.video_id
);
