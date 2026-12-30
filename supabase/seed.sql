-- Local/CI fixtures for the integration tests (npm run test:integration). Never applied to production:
-- CI pushes migrations only, and `supabase db reset` is the only thing that runs this file.
-- Every user signs in with the password in lib/__tests__/integration/fixtures.ts.

create extension if not exists pgcrypto with schema extensions;

do $$
declare
  u record;
begin
  for u in
    select * from (values
      ('11111111-1111-4111-8111-111111111111'::uuid, 'alice@example.test'),
      ('22222222-2222-4222-8222-222222222222'::uuid, 'bob@example.test'),
      ('33333333-3333-4333-8333-333333333333'::uuid, 'carol@example.test')
    ) as t(id, email)
  loop
    -- GoTrue cannot scan NULL token columns, so they are empty strings rather than defaults.
    insert into auth.users (
      instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
      raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
      confirmation_token, recovery_token, email_change_token_new, email_change
    ) values (
      '00000000-0000-0000-0000-000000000000', u.id, 'authenticated', 'authenticated', u.email,
      extensions.crypt('password123', extensions.gen_salt('bf')), now(),
      '{"provider":"email","providers":["email"]}', '{}', now(), now(),
      '', '', '', ''
    );

    insert into auth.identities (
      id, user_id, provider_id, provider, identity_data, last_sign_in_at, created_at, updated_at
    ) values (
      gen_random_uuid(), u.id, u.id::text, 'email',
      jsonb_build_object('sub', u.id::text, 'email', u.email, 'email_verified', true),
      now(), now(), now()
    );
  end loop;
end $$;

update public.user_profiles
  set display_name = 'Alice', age = 34, weight_kg = 62.5, height_cm = 168.0,
      daily_water_goal_ml = 2000, daily_calorie_goal = 2100
  where id = '11111111-1111-4111-8111-111111111111';

update public.user_profiles
  set display_name = 'Bob'
  where id = '22222222-2222-4222-8222-222222222222';

-- ── Alice: a small fixed dataset ────────────────────────────────
-- f-alice-2 and f-alice-3 share a timestamp on purpose (cursor pagination ties).
insert into public.food_entries (id, user_id, meal_name, category, timestamp, total_calories, total_protein, total_carbs, total_fat, total_fiber) values
  ('f-alice-1', '11111111-1111-4111-8111-111111111111', 'Porridge',  'Breakfast', '2025-03-01T08:00:00Z', 350, 12, 60, 7, 8),
  ('f-alice-2', '11111111-1111-4111-8111-111111111111', 'Sandwich',  'Lunch',     '2025-03-02T12:30:00Z', 480, 20, 55, 18, 5),
  ('f-alice-3', '11111111-1111-4111-8111-111111111111', 'Apple',     'Snack',     '2025-03-02T12:30:00Z', 95, 0.5, 25, 0.3, 4.4),
  ('f-alice-4', '11111111-1111-4111-8111-111111111111', 'Lasagne',   'Dinner',    '2025-03-03T19:00:00Z', 720, 35, 70, 32, 6);

insert into public.food_ingredients (id, food_entry_id, user_id, name, amount, unit, calories_per_100g, protein_per_100g, carbs_per_100g, fat_per_100g, fiber_per_100g, calculated_calories, calculated_protein, calculated_carbs, calculated_fat, calculated_fiber) values
  ('i-alice-1-a', 'f-alice-1', '11111111-1111-4111-8111-111111111111', 'Oats',  50,  'g',  380, 13, 66, 7, 10, 190, 6.5, 33, 3.5, 5),
  ('i-alice-1-b', 'f-alice-1', '11111111-1111-4111-8111-111111111111', 'Milk',  200, 'ml', 64,  3.4, 4.8, 3.6, 0, 128, 6.8, 9.6, 7.2, 0),
  ('i-alice-2-a', 'f-alice-2', '11111111-1111-4111-8111-111111111111', 'Bread', 80,  'g',  250, 9, 49, 3, 3, 200, 7.2, 39.2, 2.4, 2.4),
  ('i-alice-2-b', 'f-alice-2', '11111111-1111-4111-8111-111111111111', 'Cheese', 40, 'g',  400, 25, 1, 33, 0, 160, 10, 0.4, 13.2, 0),
  ('i-alice-3-a', 'f-alice-3', '11111111-1111-4111-8111-111111111111', 'Apple', 182, 'g',  52,  0.3, 14, 0.2, 2.4, 95, 0.5, 25, 0.3, 4.4),
  ('i-alice-4-a', 'f-alice-4', '11111111-1111-4111-8111-111111111111', 'Pasta', 150, 'g',  350, 12, 70, 1.5, 3, 525, 18, 105, 2.3, 4.5),
  ('i-alice-4-b', 'f-alice-4', '11111111-1111-4111-8111-111111111111', 'Mince', 100, 'g',  250, 26, 0, 17, 0, 250, 26, 0, 17, 0);

insert into public.water_entries (id, user_id, entry_name, timestamp, volume_preset_id, volume_ml, total_volume) values
  ('w-alice-1', '11111111-1111-4111-8111-111111111111', 'Morning glass', '2025-03-01T07:30:00Z', 'glass',       250, 250),
  ('w-alice-2', '11111111-1111-4111-8111-111111111111', 'Tea',           '2025-03-02T15:00:00Z', 'cup_regular', 240, 240),
  ('w-alice-3', '11111111-1111-4111-8111-111111111111', 'Pint',          '2025-03-03T18:00:00Z', 'pint',        568, 568);

insert into public.water_ingredients (id, water_entry_id, user_id, name, amount, unit, calories_per_100g, calculated_calories) values
  ('wi-alice-2-a', 'w-alice-2', '11111111-1111-4111-8111-111111111111', 'Milk', 20, 'ml', 64, 12.8);

insert into public.bowel_entries (id, user_id, timestamp, false_alarm, bristol_type, volume, urgency, has_blood, pain_level, notes) values
  ('b-alice-1', '11111111-1111-4111-8111-111111111111', '2025-03-01T09:00:00Z', false, 4,    'average', 'none',     false, 0, null),
  ('b-alice-2', '11111111-1111-4111-8111-111111111111', '2025-03-02T10:00:00Z', true,  null, null,      'mild',     false, 1, 'False alarm'),
  ('b-alice-3', '11111111-1111-4111-8111-111111111111', '2025-03-03T08:00:00Z', false, 6,    'large',   'urgent',   true,  6, 'Blood present');

insert into public.health_reports (id, user_id, period_start, period_end, summary_stats, correlations, ai_report_text, model) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1', '11111111-1111-4111-8111-111111111111', '2025-03-01', '2025-03-07', '{}', '[]', 'Alice report', 'test-model');

-- ── Bob: rows Alice must never see ──────────────────────────────
insert into public.food_entries (id, user_id, meal_name, category, timestamp, total_calories) values
  ('f-bob-1', '22222222-2222-4222-8222-222222222222', 'Bob toast', 'Breakfast', '2025-03-02T08:00:00Z', 200);

insert into public.food_ingredients (id, food_entry_id, user_id, name, amount, unit, calories_per_100g, calculated_calories) values
  ('i-bob-1-a', 'f-bob-1', '22222222-2222-4222-8222-222222222222', 'Toast', 80, 'g', 250, 200);

insert into public.water_entries (id, user_id, entry_name, timestamp, volume_preset_id, volume_ml, total_volume) values
  ('w-bob-1', '22222222-2222-4222-8222-222222222222', 'Bob water', '2025-03-02T09:00:00Z', 'glass', 250, 250);

insert into public.water_ingredients (id, water_entry_id, user_id, name, amount, unit, calories_per_100g, calculated_calories) values
  ('wi-bob-1-a', 'w-bob-1', '22222222-2222-4222-8222-222222222222', 'Lemon', 10, 'ml', 29, 2.9);

insert into public.bowel_entries (id, user_id, timestamp, false_alarm, bristol_type, urgency, has_blood, pain_level) values
  ('b-bob-1', '22222222-2222-4222-8222-222222222222', '2025-03-02T11:00:00Z', false, 3, 'none', false, 0);

insert into public.health_reports (id, user_id, period_start, period_end, summary_stats, correlations, ai_report_text, model) values
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1', '22222222-2222-4222-8222-222222222222', '2025-03-01', '2025-03-07', '{}', '[]', 'Bob report', 'test-model');

-- ── Carol: more rows than one export page (1000), to exercise the paging loop ──
insert into public.bowel_entries (id, user_id, timestamp, false_alarm, bristol_type, urgency, has_blood, pain_level)
select
  'b-carol-' || lpad(n::text, 4, '0'),
  '33333333-3333-4333-8333-333333333333',
  timestamptz '2025-01-01T00:00:00Z' + (n * interval '1 minute'),
  false, 4, 'none', false, 0
from generate_series(1, 1050) as n;
