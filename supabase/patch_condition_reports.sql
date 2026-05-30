-- Create condition_reports table
CREATE TABLE IF NOT EXISTS public.condition_reports (
  id           uuid        DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id      uuid        REFERENCES auth.users NOT NULL,
  booking_id   uuid        REFERENCES public.bookings NOT NULL,
  damage_locations jsonb   NOT NULL DEFAULT '[]',
  issues       jsonb       NOT NULL DEFAULT '{}',
  notes        text,
  created_at   timestamptz DEFAULT now() NOT NULL
);

ALTER TABLE public.condition_reports ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users manage own condition reports"
  ON public.condition_reports
  FOR ALL
  USING (auth.uid() = user_id);
