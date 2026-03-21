-- Add creator tracking and registration source to profiles
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS registration_source TEXT;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS is_creator BOOLEAN DEFAULT FALSE;

-- Update the handle_new_user function to capture metadata from signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (
    id, 
    username, 
    avatar_url, 
    registration_source, 
    is_creator
  )
  VALUES (
    NEW.id, 
    NEW.raw_user_meta_data->>'username', 
    NEW.raw_user_meta_data->>'avatar_url',
    NEW.raw_user_meta_data->>'registration_source',
    COALESCE((NEW.raw_user_meta_data->>'is_creator')::boolean, FALSE)
  );
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
