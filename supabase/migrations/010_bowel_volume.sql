-- Migration 010: optional volume of movement on bowel_entries
--
-- null = not recorded (always null for false alarms).
-- Run once in Supabase Dashboard → SQL Editor (or via CI, see TDR-023).

alter table public.bowel_entries
  add column if not exists volume text
    check (volume in ('trace', 'little', 'average', 'above_average', 'large'));
