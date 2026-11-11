-- Run this in the Supabase SQL Editor once.
-- Adds per-detailer instant-quote pricing (vehicle size and condition).
-- NULL means "use the defaults" (see supabase/functions/_shared/quote.js).
-- Safe to run more than once.

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS quote_settings jsonb;
