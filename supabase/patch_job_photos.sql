-- Run in Supabase SQL Editor.
-- Creates the job_photos table and enables RLS.

CREATE TABLE IF NOT EXISTS public.job_photos (
  id          uuid      DEFAULT gen_random_uuid() PRIMARY KEY,
  booking_id  uuid      REFERENCES bookings(id)  ON DELETE CASCADE,
  user_id     uuid      REFERENCES profiles(id)  ON DELETE CASCADE,
  photo_url   text      NOT NULL,
  photo_type  text      CHECK (photo_type IN ('before', 'after')),
  created_at  timestamp DEFAULT now()
);

ALTER TABLE public.job_photos ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can manage own photos" ON public.job_photos;
CREATE POLICY "Users can manage own photos"
  ON public.job_photos
  FOR ALL
  USING (auth.uid() = user_id);

-- Storage bucket: create 'job-photos' in the Supabase dashboard as a PUBLIC bucket,
-- then add a storage policy allowing authenticated users to manage objects
-- whose path starts with their user ID (uid()::text).
