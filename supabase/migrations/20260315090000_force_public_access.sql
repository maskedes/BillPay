-- Explicitly grant select to anon and authenticated
GRANT SELECT ON public.videos TO anon, authenticated;
GRANT SELECT ON public.profiles TO anon, authenticated;

-- Ensure RLS is enabled
ALTER TABLE public.videos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

-- Reset policies to be absolutely public for SELECT
DROP POLICY IF EXISTS "Videos are searchable" ON public.videos;
CREATE POLICY "Videos are searchable" ON public.videos FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "Public profiles are viewable by everyone" ON public.profiles;
CREATE POLICY "Public profiles are viewable by everyone" ON public.profiles FOR SELECT TO anon, authenticated USING (true);
