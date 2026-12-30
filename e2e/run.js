#!/usr/bin/env node
const { execFileSync, spawn } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const { assertLocalBundle, assertLocalSupabase } = require('./guard');
const { PORT: STUB_PORT } = require('./stub-server');

const root = path.resolve(__dirname, '..');
const outDir = path.join(root, 'e2e-artifacts');
const METRO_PORT = 8081;
const FUNCTIONS_ENV_FILE = path.join(outDir, 'functions.env');
const APP_ID = 'com.anonymous.FoodTrackerApp';

const children = [];
const log = (message) => console.log(`[e2e] ${message}`);

function fail(message) {
  console.error(`[e2e] ${message}`);
  process.exitCode = 1;
  throw new Error(message);
}

function run(command, args, options = {}) {
  return execFileSync(command, args, { encoding: 'utf8', cwd: root, ...options });
}

function requireTool(command, hint) {
  try {
    run('which', [command], { stdio: 'ignore' });
  } catch {
    fail(`"${command}" not found. ${hint}`);
  }
}

function localSupabaseEnv() {
  let output;
  try {
    output = run('supabase', ['status', '-o', 'env'], { stdio: ['ignore', 'pipe', 'ignore'] });
  } catch {
    fail('Local Supabase is not running. Run `supabase start` then `supabase db reset`.');
  }
  const env = {};
  for (const line of output.split('\n')) {
    const match = line.match(/^([A-Z_]+)="?(.*?)"?$/);
    if (match) env[match[1]] = match[2];
  }
  return env;
}

async function waitFor(description, check, timeoutMs) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      if (await check()) return;
    } catch {
      // keep polling until the deadline
    }
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
  fail(`Timed out waiting for ${description}.`);
}

function start(name, command, args, env) {
  const child = spawn(command, args, {
    cwd: root,
    env: { ...process.env, ...env },
    stdio: ['ignore', fs.openSync(path.join(outDir, `${name}.log`), 'w'), 'inherit'],
  });
  children.push({ name, child });
  return child;
}

function cleanup() {
  for (const { child } of children) child.kill('SIGTERM');
  try {
    run('adb', ['reverse', '--remove', `tcp:${STUB_PORT}`], { stdio: 'ignore' });
  } catch {
    // device may already be gone
  }
}

async function main() {
  requireTool(
    'maestro',
    'Install it: brew tap mobile-dev-inc/tap && brew install mobile-dev-inc/tap/maestro',
  );
  requireTool('adb', 'Install the Android SDK platform-tools.');
  requireTool('supabase', 'Install the Supabase CLI.');

  if (!/\tdevice$/m.test(run('adb', ['devices']))) {
    fail(
      'No Android emulator or device is connected. Start one, then run `npm run android` once to install the dev build.',
    );
  }
  if (!run('adb', ['shell', 'pm', 'list', 'packages', APP_ID]).includes(APP_ID)) {
    fail(`${APP_ID} is not installed. Run \`npm run android\` once to install the dev build.`);
  }

  const supabaseEnv = localSupabaseEnv();
  assertLocalSupabase(supabaseEnv.API_URL);
  if (!supabaseEnv.SERVICE_ROLE_KEY)
    fail('Could not read SERVICE_ROLE_KEY from `supabase status`.');

  const seeded = await fetch(
    `${supabaseEnv.API_URL}/rest/v1/food_entries?select=id&id=eq.f-alice-1`,
    {
      headers: {
        apikey: supabaseEnv.SERVICE_ROLE_KEY,
        Authorization: `Bearer ${supabaseEnv.SERVICE_ROLE_KEY}`,
      },
    },
  ).then((res) => (res.ok ? res.json() : []));
  if (seeded.length !== 1)
    fail('Seed data missing. Run `supabase db reset` (applies migrations and seed.sql).');

  fs.rmSync(outDir, { recursive: true, force: true });
  fs.mkdirSync(outDir, { recursive: true });

  fs.writeFileSync(
    FUNCTIONS_ENV_FILE,
    `GEMINI_API_KEY=e2e-stub-key\nGEMINI_BASE_URL=http://host.docker.internal:${STUB_PORT}\n`,
  );

  log('starting the stub server (Open Food Facts and Gemini)');
  start('stub', 'node', [path.join(__dirname, 'stub-server.js')], {});
  await waitFor(
    'the stub server',
    async () => (await fetch(`http://127.0.0.1:${STUB_PORT}/health`)).ok,
    15000,
  );

  log('serving edge functions against the stub');
  start('functions', 'supabase', ['functions', 'serve', '--env-file', FUNCTIONS_ENV_FILE], {});
  await waitFor(
    'edge functions',
    async () =>
      (await fetch(`${supabaseEnv.API_URL}/functions/v1/analyse-meal-photo`, { method: 'POST' }))
        .status !== 502,
    90000,
  );

  log('starting Metro');
  start('metro', 'npx', ['expo', 'start', '--port', String(METRO_PORT), '--clear'], {
    CI: '1',
    EXPO_PUBLIC_OFF_BASE_URL: `http://127.0.0.1:${STUB_PORT}`,
  });
  await waitFor(
    'Metro',
    async () => (await fetch(`http://127.0.0.1:${METRO_PORT}/status`)).ok,
    90000,
  );

  const bundleUrl = `http://127.0.0.1:${METRO_PORT}/node_modules/expo-router/entry.bundle?platform=android&dev=true&minify=false`;
  const bundle = await fetch(bundleUrl).then((res) => res.text());
  assertLocalBundle(bundle);
  log('guard passed: the app bundle targets local Supabase');

  for (const port of [METRO_PORT, Number(new URL(supabaseEnv.API_URL).port), STUB_PORT]) {
    run('adb', ['reverse', `tcp:${port}`, `tcp:${port}`]);
  }

  const flowArgs = process.argv.slice(2);
  const target = flowArgs.length > 0 ? flowArgs : ['e2e'];
  log(`running Maestro: ${target.join(' ')}`);
  const maestro = spawn(
    'maestro',
    [
      'test',
      '--test-output-dir',
      path.join(outDir, 'maestro'),
      '--format',
      'junit',
      '--output',
      path.join(outDir, 'report.xml'),
      '-e',
      `SUPABASE_URL=${supabaseEnv.API_URL}`,
      '-e',
      `SERVICE_ROLE_KEY=${supabaseEnv.SERVICE_ROLE_KEY}`,
      ...target,
    ],
    {
      cwd: root,
      stdio: 'inherit',
      env: {
        ...process.env,
        MAESTRO_CLI_NO_ANALYTICS: '1',
        MAESTRO_CLI_ANALYSIS_NOTIFICATION_DISABLED: 'true',
      },
    },
  );
  const code = await new Promise((resolve) => maestro.on('exit', resolve));
  await new Promise((resolve) => setTimeout(resolve, 8000));

  const shots = fs.existsSync(path.join(outDir, 'maestro'))
    ? run('find', [path.join(outDir, 'maestro'), '-name', '*.png', '-path', '*takeScreenshot*'])
        .split('\n')
        .filter(Boolean).length
    : 0;
  log(`${shots} screenshots and the JUnit report are in ${path.relative(root, outDir)}/`);
  process.exitCode = code === 0 ? 0 : 1;
}

process.on('SIGINT', () => {
  cleanup();
  process.exit(130);
});

main()
  .catch((error) => {
    if (!process.exitCode) {
      console.error(error.message);
      process.exitCode = 1;
    }
  })
  .finally(cleanup);
