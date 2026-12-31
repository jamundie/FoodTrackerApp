const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const { parseEnv } = require('node:util');
const { assertLocalSupabase } = require('../../e2e/guard');

const root = path.resolve(__dirname, '../..');

// Highest priority first, matching how Expo resolves them for a dev build.
const ENV_FILES = ['.env.development.local', '.env.local', '.env.development', '.env'];

function readDevUser(dir = root, env = process.env) {
  const merged = {};
  for (const file of [...ENV_FILES].reverse()) {
    const filePath = path.join(dir, file);
    if (fs.existsSync(filePath)) Object.assign(merged, parseEnv(fs.readFileSync(filePath, 'utf8')));
  }
  Object.assign(merged, env);

  const email = merged.EXPO_PUBLIC_DEV_EMAIL;
  const password = merged.EXPO_PUBLIC_DEV_PASSWORD;
  if (!email || !password) {
    throw new Error(
      'Set EXPO_PUBLIC_DEV_EMAIL and EXPO_PUBLIC_DEV_PASSWORD in .env.development.local (see the README).',
    );
  }
  return { email, password };
}

/** The connection always comes from `supabase status`, never from env files that may name production. */
function localSupabaseEnv() {
  let output;
  try {
    output = execFileSync('supabase', ['status', '-o', 'env'], {
      cwd: root,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    });
  } catch {
    throw new Error('Local Supabase is not running. Run `supabase start`.');
  }
  const env = {};
  for (const line of output.split('\n')) {
    const match = line.match(/^([A-Z_]+)="?(.*?)"?$/);
    if (match) env[match[1]] = match[2];
  }
  assertLocalSupabase(env.API_URL);
  return env;
}

module.exports = { localSupabaseEnv, readDevUser, root };
