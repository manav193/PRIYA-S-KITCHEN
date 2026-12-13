-- =====================================================================
-- Priya's Kitchen — Exact Drop Pin & Rapido Rider Dispatch Columns
-- Run once in the Supabase SQL Editor on existing Phase 1–4 databases.
-- =====================================================================

alter table public.orders
  add column if not exists delivery_maps_url text,
  add column if not exists delivery_landmark text;
