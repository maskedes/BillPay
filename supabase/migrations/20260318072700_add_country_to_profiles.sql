-- Add country information to profiles
ALTER TABLE public.profiles 
ADD COLUMN IF NOT EXISTS country_code TEXT,
ADD COLUMN IF NOT EXISTS country_name TEXT;
