-- Run once in the Supabase SQL Editor.
-- Adds google_review_url to the profiles table for the auto review-request feature.

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS google_review_url TEXT;
