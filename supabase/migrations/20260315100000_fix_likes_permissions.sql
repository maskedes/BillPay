-- Ensure table-level permissions for likes
GRANT SELECT, INSERT, DELETE ON public.likes TO anon, authenticated;

-- Reinforce RLS
ALTER TABLE public.likes ENABLE ROW LEVEL SECURITY;

-- Select: Anyone can see like counts/status
DROP POLICY IF EXISTS "Anyone can see likes" ON public.likes;
CREATE POLICY "Anyone can see likes" ON public.likes FOR SELECT TO anon, authenticated USING (true);

-- Insert: Only authenticated users can like, and only for themselves
DROP POLICY IF EXISTS "Authenticated users can like" ON public.likes;
CREATE POLICY "Authenticated users can like" ON public.likes FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);

-- Delete: Users can only remove their own likes
DROP POLICY IF EXISTS "Users can unlike" ON public.likes;
CREATE POLICY "Users can unlike" ON public.likes FOR DELETE TO authenticated USING (auth.uid() = user_id);
