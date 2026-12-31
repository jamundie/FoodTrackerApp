const { execFileSync } = require('node:child_process');

const LOCAL_HOSTS = ['127.0.0.1', 'localhost'];

function localSupabaseEnv() {
  if (process.env.SUPABASE_TEST_URL) {
    return {
      API_URL: process.env.SUPABASE_TEST_URL,
      ANON_KEY: process.env.SUPABASE_TEST_ANON_KEY,
      SERVICE_ROLE_KEY: process.env.SUPABASE_TEST_SERVICE_ROLE_KEY,
      DB_URL: process.env.SUPABASE_TEST_DB_URL,
    };
  }
  let output;
  try {
    output = execFileSync('supabase', ['status', '-o', 'env'], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    });
  } catch {
    throw new Error(
      'Local Supabase is not running. Run `supabase start` then `supabase db reset`, then retry.',
    );
  }
  const env = {};
  for (const line of output.split('\n')) {
    const match = line.match(/^([A-Z_]+)="?(.*?)"?$/);
    if (match) env[match[1]] = match[2];
  }
  return env;
}

module.exports = async function globalSetup() {
  const env = localSupabaseEnv();
  if (!env.API_URL || !env.ANON_KEY || !env.SERVICE_ROLE_KEY) {
    throw new Error('Could not read API_URL, ANON_KEY and SERVICE_ROLE_KEY from local Supabase.');
  }

  // These tests insert, update and delete rows and use the service-role key. Never let them near a real project.
  const { hostname } = new URL(env.API_URL);
  if (!LOCAL_HOSTS.includes(hostname)) {
    throw new Error(`Refusing to run integration tests against non-local host "${hostname}".`);
  }

  process.env.EXPO_PUBLIC_SUPABASE_URL = env.API_URL;
  process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY = env.ANON_KEY;
  process.env.SUPABASE_TEST_SERVICE_ROLE_KEY = env.SERVICE_ROLE_KEY;
  process.env.SUPABASE_TEST_DB_URL = env.DB_URL;

  const foodIds = async (filter) => {
    const res = await fetch(`${env.API_URL}/rest/v1/food_entries?select=id&${filter}&limit=1`, {
      headers: { apikey: env.SERVICE_ROLE_KEY, Authorization: `Bearer ${env.SERVICE_ROLE_KEY}` },
    });
    return res.ok ? res.json() : [];
  };

  if ((await foodIds('id=like.seed-*')).length > 0) {
    throw new Error(
      'The database holds `npm run db:seed` data, which breaks the fixture counts. Run `supabase db reset` first.',
    );
  }
  if ((await foodIds('id=eq.f-alice-1')).length !== 1) {
    throw new Error(
      'Seed data missing. Run `supabase db reset` (applies migrations and seed.sql).',
    );
  }
};
