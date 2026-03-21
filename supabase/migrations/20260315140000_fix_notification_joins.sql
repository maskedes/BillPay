-- 1. Redefine notifications foreign keys to point to public.profiles
-- This ensures that Supabase/PostgREST can handle automatic joins between notifications and profiles.
ALTER TABLE public.notifications DROP CONSTRAINT IF EXISTS notifications_user_id_fkey;
ALTER TABLE public.notifications DROP CONSTRAINT IF EXISTS notifications_actor_id_fkey;

-- We still allow user_id and actor_id to be NULL if needed, but they should point to profiles
ALTER TABLE public.notifications 
ADD CONSTRAINT notifications_user_id_fkey 
FOREIGN KEY (user_id) REFERENCES public.profiles(id) ON DELETE CASCADE;

ALTER TABLE public.notifications 
ADD CONSTRAINT notifications_actor_id_fkey 
FOREIGN KEY (actor_id) REFERENCES public.profiles(id) ON DELETE CASCADE;

-- 2. Ensure RLS policies are broad enough for notifications
-- Users must be able to see notifications where they are the recipient
DROP POLICY IF EXISTS "Users can view own notifications" ON public.notifications;
DROP POLICY IF EXISTS "Users can view their own notifications" ON public.notifications;

CREATE POLICY "Users can view own notifications" 
ON public.notifications FOR SELECT 
TO authenticated 
USING (auth.uid() = user_id);

CREATE POLICY "Users can update own notifications" 
ON public.notifications FOR UPDATE 
TO authenticated 
USING (auth.uid() = user_id);

-- 3. Fix video_views relationship to profiles for better tracking
ALTER TABLE public.video_views DROP CONSTRAINT IF EXISTS video_views_viewer_id_fkey;
ALTER TABLE public.video_views 
ADD CONSTRAINT video_views_viewer_id_fkey 
FOREIGN KEY (viewer_id) REFERENCES public.profiles(id) ON DELETE SET NULL;

-- 4. Re-grant permissions for safety
GRANT SELECT, INSERT, UPDATE ON public.notifications TO authenticated;
GRANT SELECT, INSERT ON public.video_views TO authenticated, anon;
