-- Allow creators (owners) to delete their own videos without needing special verification
DROP POLICY IF EXISTS "Verified users can delete own videos" ON public.videos;
DROP POLICY IF EXISTS "Users can delete own videos" ON public.videos;

CREATE POLICY "Owners can delete own videos" 
ON public.videos 
FOR DELETE 
TO authenticated 
USING (auth.uid() = user_id);
