-- FoodTrackerApp — UPDATE RLS policy for bowel entries.
-- 002 only created select / insert / delete policies, so .update() would match 0 rows without erroring.

drop policy if exists "users update own bowel entries" on public.bowel_entries;
create policy "users update own bowel entries"
  on public.bowel_entries for update
  using (auth.uid() = user_id) with check (auth.uid() = user_id);
