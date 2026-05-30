-- Run this in the Supabase SQL Editor if vehicles aren't saving.
-- Safe to run multiple times — drops policies first then recreates them.
-- NOTE: vehicles has no user_id column; security is enforced via client_id → clients.user_id.

ALTER TABLE public.vehicles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "vehicles: owner select" ON public.vehicles;
DROP POLICY IF EXISTS "vehicles: owner insert" ON public.vehicles;
DROP POLICY IF EXISTS "vehicles: owner update" ON public.vehicles;
DROP POLICY IF EXISTS "vehicles: owner delete" ON public.vehicles;

CREATE POLICY "vehicles: owner select" ON public.vehicles
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM public.clients WHERE clients.id = vehicles.client_id AND clients.user_id = auth.uid())
  );

CREATE POLICY "vehicles: owner insert" ON public.vehicles
  FOR INSERT WITH CHECK (
    EXISTS (SELECT 1 FROM public.clients WHERE clients.id = vehicles.client_id AND clients.user_id = auth.uid())
  );

CREATE POLICY "vehicles: owner update" ON public.vehicles
  FOR UPDATE USING (
    EXISTS (SELECT 1 FROM public.clients WHERE clients.id = vehicles.client_id AND clients.user_id = auth.uid())
  );

CREATE POLICY "vehicles: owner delete" ON public.vehicles
  FOR DELETE USING (
    EXISTS (SELECT 1 FROM public.clients WHERE clients.id = vehicles.client_id AND clients.user_id = auth.uid())
  );
