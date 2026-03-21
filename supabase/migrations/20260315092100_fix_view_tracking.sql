-- Allow view tracking for everyone
GRANT INSERT, SELECT ON public.video_views TO anon, authenticated;

-- Ensure RLS doesn't block inserts
ALTER TABLE public.video_views ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Enable insert for all" ON public.video_views;
CREATE POLICY "Enable insert for all" ON public.video_views FOR INSERT TO anon, authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "Enable select for all" ON public.video_views;
CREATE POLICY "Enable select for all" ON public.video_views FOR SELECT TO anon, authenticated USING (true);
