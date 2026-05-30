-- Run in Supabase SQL Editor.
ALTER TABLE public.estimates ADD COLUMN IF NOT EXISTS custom_items jsonb NOT NULL DEFAULT '[]';
ALTER TABLE public.bookings  ADD COLUMN IF NOT EXISTS custom_items jsonb NOT NULL DEFAULT '[]';
