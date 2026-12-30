const LOCAL_HOSTS = ['127.0.0.1', 'localhost'];

const EFFECTIVE_SUPABASE_URL =
  /"EXPO_PUBLIC_SUPABASE_URL":\s*\{\s*enumerable:\s*true,\s*value:\s*"([^"]*)"/;

const SETUP_HINT =
  'Create .env.development.local (gitignored) with EXPO_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321, ' +
  'EXPO_PUBLIC_SUPABASE_ANON_KEY and EXPO_PUBLIC_DEV_EMAIL/EXPO_PUBLIC_DEV_PASSWORD for a seeded user ' +
  '(values: `supabase status -o env`, user alice@example.test / password123). See the e2e section of the README.';

function assertLocalSupabase(url) {
  let hostname;
  try {
    hostname = new URL(url).hostname;
  } catch {
    throw new Error(`e2e refuses to run: "${url}" is not a valid Supabase URL. ${SETUP_HINT}`);
  }
  if (!LOCAL_HOSTS.includes(hostname)) {
    throw new Error(
      `e2e refuses to run: the app would talk to "${hostname}", not a local Supabase. ${SETUP_HINT}`,
    );
  }
}

/** Throws unless the Metro bundle's effective EXPO_PUBLIC_SUPABASE_URL is a local host. */
function assertLocalBundle(bundleText) {
  const match = EFFECTIVE_SUPABASE_URL.exec(bundleText);
  if (!match) {
    throw new Error(
      `e2e refuses to run: no EXPO_PUBLIC_SUPABASE_URL found in the served bundle. ${SETUP_HINT}`,
    );
  }
  assertLocalSupabase(match[1]);
}

module.exports = { assertLocalBundle, assertLocalSupabase, LOCAL_HOSTS };
