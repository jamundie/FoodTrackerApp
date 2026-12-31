// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');
const prettierConfig = require('eslint-config-prettier/flat');
const reactNative = require('eslint-plugin-react-native');
const jest = require('eslint-plugin-jest');

// Imported by the Deno edge functions, which need explicit relative `.ts` specifiers.
const denoSharedFiles = [
  'lib/insightsEngine.ts',
  'lib/ingredientTags.ts',
  'lib/entryMappers.ts',
  'utils/dateUtils.ts',
  'types/tracking.ts',
  'types/ingredient.ts',
];

const testFiles = ['jest.setup.ts', '**/__tests__/**'];

// no-restricted-imports: flat config replaces (not merges) a rule per matching file, so every
// block composes its options from these pieces.
const parentRelative = {
  group: ['../*'],
  message: "Use the '@/' alias instead of parent-relative imports.",
};
const supabaseClient = {
  group: ['@/lib/supabase', './supabase'],
  message:
    'Only lib/trackingService.ts and hooks/AuthContext.tsx may import the Supabase client. Add a function to @/lib/trackingService and reach it through a hook (e.g. useTracking).',
};
const uiServices = {
  group: ['@/lib/trackingService', '@/lib/openFoodFactsService', '@/lib/geminiService'],
  message:
    'Components and screens must not import persistence or network services. Use a hook from @/hooks (e.g. useTracking, useFoodSearch, useBarcodeLookup).',
};
const otherChartLibraries = {
  group: [
    'victory*',
    'react-native-chart-kit',
    'react-native-svg-charts',
    'react-native-gifted-charts',
    'recharts',
    'chart.js',
    'react-chartjs-2',
    'd3',
    'd3-*',
    'echarts*',
    '@visx/*',
    '@nivo/*',
  ],
  message:
    'Skia is the only chart library. Draw with @shopify/react-native-skia (see ProgressChart.tsx).',
};

const restrictedImports = (...extraPatterns) => [
  'error',
  { patterns: [parentRelative, otherChartLibraries, ...extraPatterns] },
];

// no-restricted-syntax: same composition rule as above.
const syntax = (selector, message) => ({ selector, message });

const noEffectsOutsideHooks = [
  syntax(
    'CallExpression[callee.name=/^use(Layout)?Effect$/]',
    'useEffect is only allowed in hooks/. Move it into a named hook in @/hooks (e.g. useDebounce, useTransientFlag, useRefreshOnFocus) and call that.',
  ),
  syntax(
    "CallExpression[callee.type='MemberExpression'][callee.property.name=/^use(Layout)?Effect$/]",
    'useEffect is only allowed in hooks/. Move it into a named hook in @/hooks (e.g. useDebounce, useTransientFlag, useRefreshOnFocus) and call that.',
  ),
];

const noBareDateNow = [
  syntax(
    "CallExpression[callee.type='MemberExpression'][callee.object.name='Date'][callee.property.name='now']",
    'Do not use Date.now(). Use generateId(), createTimestamp() or another helper from @/utils/dateUtils.',
  ),
];

const noRawTimers = [
  syntax(
    'CallExpression[callee.name=/^(setTimeout|setInterval)$/]',
    'No raw timers in components or screens. Use a hook from @/hooks that cleans up on unmount (useDebounce, useTransientFlag).',
  ),
  syntax(
    "CallExpression[callee.type='MemberExpression'][callee.property.name=/^(setTimeout|setInterval)$/]",
    'No raw timers in components or screens. Use a hook from @/hooks that cleans up on unmount (useDebounce, useTransientFlag).',
  ),
];

const swallowedErrorMessage =
  'Do not swallow errors. Let them throw (lib/exec.ts: exec, execMaybe, execCount) and surface them in state or an Alert; do not return a fallback value.';
const noSwallowedErrors = [
  syntax(
    "CallExpression[callee.property.name='catch'] > ArrowFunctionExpression[body.type='ArrayExpression']",
    swallowedErrorMessage,
  ),
  syntax(
    "CallExpression[callee.property.name='catch'] > ArrowFunctionExpression[body.type='BlockStatement'][body.body.length=0]",
    swallowedErrorMessage,
  ),
  syntax(
    "CallExpression[callee.property.name='catch'] > ArrowFunctionExpression[body.type='Identifier'][body.name='undefined']",
    swallowedErrorMessage,
  ),
  syntax(
    "CallExpression[callee.property.name='catch'] > ArrowFunctionExpression[body.type='Literal'][body.value=null]",
    swallowedErrorMessage,
  ),
];

const noLiteralExpect = [
  syntax(
    "CallExpression[callee.name='expect'][arguments.0.type='Literal']",
    'expect() on a literal can never fail. Assert on a value produced by the code under test.',
  ),
];

const restrictedSyntax = (...groups) => ['error', ...groups.flat()];

module.exports = defineConfig([
  expoConfig,
  prettierConfig,
  {
    ignores: ['dist/*', 'supabase/functions/**'],
  },
  {
    files: ['**/*.{ts,tsx}'],
    rules: { '@typescript-eslint/no-explicit-any': 'error' },
  },
  {
    plugins: { 'react-native': reactNative },
    rules: {
      'no-empty': 'error',
      'react-native/no-inline-styles': 'error',
      'no-restricted-imports': restrictedImports(supabaseClient),
      'no-restricted-syntax': restrictedSyntax(
        noEffectsOutsideHooks,
        noBareDateNow,
        noSwallowedErrors,
      ),
    },
  },
  {
    files: ['hooks/**'],
    rules: {
      'no-restricted-syntax': restrictedSyntax(noBareDateNow, noSwallowedErrors),
    },
  },
  {
    files: ['utils/dateUtils.ts'],
    rules: {
      'no-restricted-syntax': restrictedSyntax(noEffectsOutsideHooks, noSwallowedErrors),
    },
  },
  {
    // UI never talks to persistence or network services directly: go through a hook (hooks/).
    files: ['components/**', 'app/**'],
    ignores: ['**/__tests__/**'],
    rules: {
      'no-restricted-imports': restrictedImports(supabaseClient, uiServices),
      'no-restricted-syntax': restrictedSyntax(
        noEffectsOutsideHooks,
        noBareDateNow,
        noRawTimers,
        noSwallowedErrors,
      ),
    },
  },
  {
    files: [
      'lib/trackingService.ts',
      'hooks/AuthContext.tsx',
      'lib/__tests__/trackingService.test.ts',
      'lib/__tests__/integration/**',
    ],
    rules: { 'no-restricted-imports': restrictedImports() },
  },
  {
    files: testFiles,
    plugins: { jest },
    rules: {
      '@typescript-eslint/no-require-imports': 'off', // jest.mock factories run before imports bind
      'no-restricted-syntax': restrictedSyntax(noSwallowedErrors, noLiteralExpect),
      'jest/expect-expect': ['error', { assertFunctionNames: ['expect', 'expect*'] }],
      'jest/no-conditional-expect': 'error',
      'jest/no-disabled-tests': 'error',
      'jest/no-focused-tests': 'error',
      'jest/no-standalone-expect': 'error',
      'jest/valid-expect': 'error',
      'jest/valid-expect-in-promise': 'error',
      'jest/no-identical-title': 'error',
    },
  },
  {
    files: ['components/__tests__/*.{ts,tsx}'],
    rules: {
      'no-restricted-syntax': [
        'error',
        syntax(
          'Program',
          'Component tests must live in a subfolder of components/__tests__/ (forms, lists, modals, screens, charts), never in its root.',
        ),
      ],
    },
  },
  {
    files: denoSharedFiles,
    rules: { 'no-restricted-imports': 'off' },
  },
  {
    // Node tooling, not app code: polls with wall-clock deadlines.
    files: ['e2e/run.js'],
    languageOptions: { globals: { __dirname: 'readonly' } },
    rules: { 'no-restricted-syntax': restrictedSyntax(noSwallowedErrors) },
  },
  {
    files: ['scripts/**/*.js'],
    languageOptions: { globals: { __dirname: 'readonly' } },
    rules: { 'no-restricted-syntax': restrictedSyntax(noSwallowedErrors, noBareDateNow) },
  },
  {
    // Run by Maestro's script engine, which injects these globals and the flow's env values.
    files: ['e2e/scripts/*.js'],
    languageOptions: {
      globals: {
        http: 'readonly',
        json: 'readonly',
        output: 'writable',
        SUPABASE_URL: 'readonly',
        SERVICE_ROLE_KEY: 'readonly',
        TABLE: 'readonly',
        QUERY: 'readonly',
        USER_ID: 'readonly',
        ENTRY_ID: 'readonly',
      },
    },
    rules: { 'no-restricted-syntax': restrictedSyntax(noSwallowedErrors) },
  },
]);
