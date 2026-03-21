-- Allow public (anon) access to profiles and videos
DROP POLICY IF EXISTS "Public profiles are viewable by everyone" ON public.profiles;
CREATE POLICY "Public profiles are viewable by everyone" 
ON public.profiles 
FOR SELECT 
USING (true);

DROP POLICY IF EXISTS "Videos are searchable" ON public.videos;
CREATE POLICY "Videos are searchable" 
ON public.videos 
FOR SELECT 
USING (true);
