-- Update payment_transactions for donations
ALTER TABLE payment_transactions 
ADD COLUMN IF NOT EXISTS type TEXT DEFAULT 'subscription',
ADD COLUMN IF NOT EXISTS creator_id UUID REFERENCES auth.users(id),
ADD COLUMN IF NOT EXISTS video_id UUID REFERENCES videos(id),
ADD COLUMN IF NOT EXISTS metadata JSONB DEFAULT '{}'::jsonb;
