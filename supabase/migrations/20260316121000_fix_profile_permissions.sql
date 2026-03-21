-- Grant permissions for profiles table to service_role
GRANT ALL ON TABLE public.profiles TO postgres, service_role;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
