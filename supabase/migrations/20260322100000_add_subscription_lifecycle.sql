-- Add subscription lifecycle columns to profiles
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS premium_expires_at TIMESTAMPTZ;

-- Add index for efficient expiration checks
CREATE INDEX IF NOT EXISTS idx_profiles_premium_expires_at ON public.profiles(premium_expires_at);

-- COMMENT: This column will track when a user's premium status should be automatically revoked or renewed.
