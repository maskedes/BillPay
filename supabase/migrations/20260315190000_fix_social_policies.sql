-- Add missing policies for likes and follows tables

-- LIKES POLICIES
DROP POLICY IF EXISTS "Anyone can view likes" ON public.likes;
CREATE POLICY "Anyone can view likes" ON public.likes FOR SELECT USING (true);

DROP POLICY IF EXISTS "Auth users can like" ON public.likes;
CREATE POLICY "Auth users can like" ON public.likes FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can unlike" ON public.likes;
CREATE POLICY "Users can unlike" ON public.likes FOR DELETE TO authenticated USING (auth.uid() = user_id);

-- FOLLOWS POLICIES (Safety check)
DROP POLICY IF EXISTS "Anyone can see follows" ON public.follows;
CREATE POLICY "Anyone can see follows" ON public.follows FOR SELECT USING (true);

DROP POLICY IF EXISTS "Auth users can follow" ON public.follows;
CREATE POLICY "Auth users can follow" ON public.follows FOR INSERT TO authenticated WITH CHECK (auth.uid() = follower_id);

DROP POLICY IF EXISTS "Users can unfollow" ON public.follows;
CREATE POLICY "Users can unfollow" ON public.follows FOR DELETE TO authenticated USING (auth.uid() = follower_id);
