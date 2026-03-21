-- Enable pg_trgm for GIN indexes that support ILIKE queries
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- Index for searching in videos caption (GIN index with gin_trgm_ops for infix search)
CREATE INDEX IF NOT EXISTS idx_videos_caption_trgm ON public.videos USING GIN (caption gin_trgm_ops);

-- Index for searching in videos category
CREATE INDEX IF NOT EXISTS idx_videos_category_trgm ON public.videos USING GIN (category gin_trgm_ops);

-- Index for searching in profiles username
CREATE INDEX IF NOT EXISTS idx_profiles_username_trgm ON public.profiles USING GIN (username gin_trgm_ops);

-- Index for searching in profiles full_name
CREATE INDEX IF NOT EXISTS idx_profiles_full_name_trgm ON public.profiles USING GIN (full_name gin_trgm_ops);

-- Standard btree indexes for equality checks (sorting/filtering)
CREATE INDEX IF NOT EXISTS idx_videos_created_at ON public.videos (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_videos_user_id ON public.videos (user_id);
CREATE INDEX IF NOT EXISTS idx_videos_category ON public.videos (category);
CREATE INDEX IF NOT EXISTS idx_videos_type ON public.videos (type);
