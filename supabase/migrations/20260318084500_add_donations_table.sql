-- Create donations table
CREATE TABLE IF NOT EXISTS donations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  donor_id UUID REFERENCES auth.users(id),
  creator_id UUID REFERENCES auth.users(id),
  video_id UUID REFERENCES videos(id),
  amount DECIMAL(12, 2) NOT NULL,
  currency TEXT DEFAULT 'UGX',
  status TEXT DEFAULT 'PENDING',
  merchant_reference TEXT UNIQUE,
  order_tracking_id TEXT,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- Enable RLS
ALTER TABLE donations ENABLE ROW LEVEL SECURITY;

-- Policies
CREATE POLICY "Donors can see their own donations"
  ON donations FOR SELECT TO authenticated
  USING (auth.uid() = donor_id);

CREATE POLICY "Creators can see donations directed to them"
  ON donations FOR SELECT TO authenticated
  USING (auth.uid() = creator_id);

-- Enable Realtime
ALTER PUBLICATION supabase_realtime ADD TABLE donations;
