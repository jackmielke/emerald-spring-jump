CREATE TABLE public.leaderboard (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  world TEXT NOT NULL CHECK (world IN ('meadow', 'aurora', 'lava')),
  name TEXT NOT NULL CHECK (char_length(name) BETWEEN 1 AND 12),
  time_ms INTEGER NOT NULL CHECK (time_ms > 1000 AND time_ms < 3600000),
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

CREATE INDEX leaderboard_world_time_idx ON public.leaderboard (world, time_ms ASC);

GRANT SELECT, INSERT ON public.leaderboard TO anon;
GRANT SELECT, INSERT ON public.leaderboard TO authenticated;
GRANT ALL ON public.leaderboard TO service_role;

ALTER TABLE public.leaderboard ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view scores"
  ON public.leaderboard FOR SELECT
  USING (true);

CREATE POLICY "Anyone can submit scores"
  ON public.leaderboard FOR INSERT
  WITH CHECK (true);