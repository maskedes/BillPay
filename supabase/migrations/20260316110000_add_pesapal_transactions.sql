-- Create payment_transactions table to track Pesapal payments
CREATE TABLE IF NOT EXISTS public.payment_transactions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
    order_tracking_id TEXT UNIQUE,
    merchant_reference TEXT UNIQUE,
    amount NUMERIC(10, 2) NOT NULL,
    currency TEXT DEFAULT 'KES',
    status TEXT DEFAULT 'PENDING', -- PENDING, COMPLETED, FAILED, INVALID
    payment_method TEXT DEFAULT 'pesapal',
    description TEXT,
    raw_response JSONB,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Enable RLS
ALTER TABLE public.payment_transactions ENABLE ROW LEVEL SECURITY;

-- Users can view their own transactions
CREATE POLICY "Users can view own transactions" 
ON public.payment_transactions FOR SELECT 
TO authenticated 
USING (auth.uid() = user_id);

-- Enable Realtime
ALTER PUBLICATION supabase_realtime ADD TABLE public.payment_transactions;

-- Update profiles table to make sure it exists (it should, based on previous migrations)
-- We already have is_premium in profiles from 20260315220000_add_premium_support.sql
