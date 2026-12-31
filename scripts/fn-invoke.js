#!/usr/bin/env node
const { createClient } = require('@supabase/supabase-js');
const { loadFixture } = require('./lib/fixture');
const { localSupabaseEnv, readDevUser } = require('./lib/localEnv');

const USAGE = 'Usage: npm run fn:invoke -- <function-name> <fixture.json>';

async function main() {
  const [name, fixture] = process.argv.slice(2);
  if (!name || !fixture) throw new Error(USAGE);
  const body = loadFixture(fixture);

  const devUser = readDevUser();
  const env = localSupabaseEnv();
  const client = createClient(env.API_URL, env.ANON_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await client.auth.signInWithPassword(devUser);
  if (error) throw new Error(`Sign-in failed: ${error.message}. Run \`npm run db:seed\` first.`);

  const response = await fetch(`${env.API_URL}/functions/v1/${name}`, {
    method: 'POST',
    headers: {
      apikey: env.ANON_KEY,
      Authorization: `Bearer ${data.session.access_token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });

  console.log(`${response.status} ${response.statusText}`);
  console.log(await response.text());
  if (response.status === 502 || response.status === 503) {
    console.error(
      'Are the edge functions being served? `supabase functions serve --env-file supabase/functions/.env`',
    );
  }
  if (!response.ok) process.exitCode = 1;
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
