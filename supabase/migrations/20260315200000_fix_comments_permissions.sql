-- Fix comments permissions: public read, auth-only write/delete

-- Revoke INSERT and DELETE from anon (they should only read)
REVOKE INSERT, DELETE ON public.comments FROM anon;

-- Ensure authenticated users have full access
GRANT SELECT, INSERT, DELETE ON public.comments TO authenticated;

-- Ensure anon can only read
GRANT SELECT ON public.comments TO anon;

-- Re-confirm RLS policies (idempotent)
DROP POLICY IF EXISTS "Comments viewable by everyone" ON public.comments;
CREATE POLICY "Comments viewable by everyone" ON public.comments FOR SELECT USING (true);

DROP POLICY IF EXISTS "Auth users can post comments" ON public.comments;
CREATE POLICY "Auth users can post comments" ON public.comments FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can delete own comments" ON public.comments;
CREATE POLICY "Users can delete own comments" ON public.comments FOR DELETE TO authenticated USING (auth.uid() = user_id);
