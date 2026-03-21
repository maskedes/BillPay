-- 1. Enable Realtime for notifications table
-- This allows the dashboard and notification screen to update instantly when new interactions occur.
BEGIN;
  DO $$ 
  BEGIN
    IF NOT EXISTS (
      SELECT 1 FROM pg_publication_tables 
      WHERE pubname = 'supabase_realtime' 
      AND schemaname = 'public' 
      AND tablename = 'notifications'
    ) THEN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.notifications;
    END IF;
  EXCEPTION 
    WHEN OTHERS THEN 
      -- Handle case where publication doesn't exist yet
      CREATE PUBLICATION supabase_realtime FOR TABLE public.notifications;
  END $$;
COMMIT;

-- 2. Ensure all existing notifications have valid FKs (cleanup if necessary)
-- If there are notifications pointing to non-existent profiles, the joins might fail.
DELETE FROM public.notifications WHERE actor_id NOT IN (SELECT id FROM public.profiles) AND actor_id IS NOT NULL;
DELETE FROM public.notifications WHERE user_id NOT IN (SELECT id FROM public.profiles);

-- 3. Re-enforce direct FK for clarity and better joining
ALTER TABLE public.notifications DROP CONSTRAINT IF EXISTS notifications_actor_id_fkey;
ALTER TABLE public.notifications 
ADD CONSTRAINT notifications_actor_id_fkey 
FOREIGN KEY (actor_id) REFERENCES public.profiles(id) ON DELETE CASCADE;
