-- Enable Realtime for videos table to update stats (views, likes, comments) instantly on the dashboard
BEGIN;
  DO $$ 
  BEGIN
    IF NOT EXISTS (
      SELECT 1 FROM pg_publication_tables 
      WHERE pubname = 'supabase_realtime' 
      AND schemaname = 'public' 
      AND tablename = 'videos'
    ) THEN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.videos;
    END IF;
  EXCEPTION 
    WHEN OTHERS THEN 
      CREATE PUBLICATION supabase_realtime FOR TABLE public.videos;
  END $$;
COMMIT;
