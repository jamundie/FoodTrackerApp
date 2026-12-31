#!/usr/bin/env node
const { createClient } = require('@supabase/supabase-js');
const { buildDataset, DAYS } = require('./lib/dataset');
const { localSupabaseEnv, readDevUser } = require('./lib/localEnv');

const PROFILE = {
  display_name: 'Dev User',
  daily_water_goal_ml: 2000,
  daily_calorie_goal: 2000,
  daily_protein_goal: 100,
  daily_carb_goal: 250,
  daily_fat_goal: 70,
};
const BATCH = 500;

function check({ data, error }, what) {
  if (error) throw new Error(`${what} failed: ${error.message}`);
  return data;
}

async function ensureUser(admin, { email, password }) {
  const { users } = check(await admin.auth.admin.listUsers({ perPage: 1000 }), 'Listing users');
  const existing = users.find((user) => user.email === email.toLowerCase());
  if (existing) {
    check(await admin.auth.admin.updateUserById(existing.id, { password }), 'Updating the user');
    return existing.id;
  }
  const { user } = check(
    await admin.auth.admin.createUser({ email, password, email_confirm: true }),
    'Creating the user',
  );
  return user.id;
}

async function main() {
  const devUser = readDevUser();
  const env = localSupabaseEnv();
  const admin = createClient(env.API_URL, env.SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const userId = await ensureUser(admin, devUser);
  const rows = buildDataset({ userId });
  const tables = [
    ['food_entries', rows.foodEntries],
    ['food_ingredients', rows.foodIngredients],
    ['water_entries', rows.waterEntries],
    ['bowel_entries', rows.bowelEntries],
  ];

  // Ingredients are removed by the cascade; only rows from an earlier seed are touched.
  for (const table of ['food_entries', 'water_entries', 'bowel_entries']) {
    check(
      await admin.from(table).delete().eq('user_id', userId).like('id', 'seed-%'),
      `Clearing ${table}`,
    );
  }
  for (const [table, data] of tables) {
    for (let i = 0; i < data.length; i += BATCH) {
      check(await admin.from(table).insert(data.slice(i, i + BATCH)), `Inserting ${table}`);
    }
  }
  // A profile someone has already filled in is left alone.
  check(
    await admin.from('user_profiles').update(PROFILE).eq('id', userId).eq('display_name', ''),
    'Saving the profile',
  );

  console.log(
    `Seeded ${devUser.email} with ${DAYS} days: ${rows.foodEntries.length} meals, ` +
      `${rows.waterEntries.length} drinks, ${rows.bowelEntries.length} bowel entries.`,
  );
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
