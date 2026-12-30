-- FoodTrackerApp — UPDATE RLS policies for entries and their ingredients.
-- 001 only created select / insert / delete policies, so .update() matched 0 rows without erroring.

drop policy if exists "users update own food entries" on public.food_entries;
create policy "users update own food entries"
  on public.food_entries for update
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "users update own food ingredients" on public.food_ingredients;
create policy "users update own food ingredients"
  on public.food_ingredients for update
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "users update own water entries" on public.water_entries;
create policy "users update own water entries"
  on public.water_entries for update
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "users update own water ingredients" on public.water_ingredients;
create policy "users update own water ingredients"
  on public.water_ingredients for update
  using (auth.uid() = user_id) with check (auth.uid() = user_id);
