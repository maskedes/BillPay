-- Grant permissions for payment_transactions table
GRANT ALL ON TABLE public.payment_transactions TO postgres, service_role;
GRANT SELECT, INSERT, UPDATE ON TABLE public.payment_transactions TO authenticated;

-- Grant permissions for profiles table
GRANT ALL ON TABLE public.profiles TO postgres, service_role;

-- Ensure RLS is correctly configured
ALTER TABLE public.payment_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

-- Policy for service role (it bypasses RLS anyway, but good for clarity)
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_policies WHERE policyname = 'Service role can do everything on transactions'
    ) THEN
        CREATE POLICY "Service role can do everything on transactions" 
        ON public.payment_transactions FOR ALL 
        TO service_role 
        USING (true) 
        WITH CHECK (true);
    END IF;
END
$$;
