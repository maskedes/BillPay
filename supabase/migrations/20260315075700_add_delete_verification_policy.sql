-- Strict policy: Only verified users can delete their own videos
DROP POLICY IF EXISTS "Users can delete own videos" ON public.videos;
DROP POLICY IF EXISTS "Verified users can delete own videos" ON public.videos;

CREATE POLICY "Verified users can delete own videos" 
ON public.videos 
FOR DELETE 
TO authenticated 
USING (
  auth.uid() = user_id 
  AND EXISTS (
    SELECT 1 FROM public.profiles 
    WHERE id = auth.uid() AND is_verified = true
  )
);
