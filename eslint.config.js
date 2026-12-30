// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');
const prettierConfig = require('eslint-config-prettier/flat');

// Imported by the Deno edge functions, which need explicit relative `.ts` specifiers.
const denoSharedFiles = [
  'lib/insightsEngine.ts',
  'lib/ingredientTags.ts',
  'lib/entryMappers.ts',
  'utils/dateUtils.ts',
  'types/tracking.ts',
  'types/ingredient.ts',
];

module.exports = defineConfig([
  expoConfig,
  prettierConfig,
  {
    ignores: ['dist/*', 'supabase/functions/**'],
  },
  {
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['../*'],
              message: "Use the '@/' alias instead of parent-relative imports.",
            },
          ],
        },
      ],
    },
  },
  {
    // UI never talks to persistence or network services directly: go through a hook (hooks/).
    // This block replaces the rule above for these files, so it repeats the parent-relative pattern.
    files: ['components/**', 'app/**'],
    ignores: ['**/__tests__/**'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['../*'],
              message: "Use the '@/' alias instead of parent-relative imports.",
            },
            {
              group: [
                '@/lib/supabase',
                '@/lib/trackingService',
                '@/lib/openFoodFactsService',
                '@/lib/geminiService',
              ],
              message:
                'Components and screens must not import persistence or network services. Use a hook from @/hooks (e.g. useTracking, useFoodSearch).',
            },
          ],
        },
      ],
    },
  },
  {
    // jest.mock factories run before imports are bound, so they must use require()
    files: ['jest.setup.ts', '**/__tests__/**'],
    rules: { '@typescript-eslint/no-require-imports': 'off' },
  },
  {
    files: denoSharedFiles,
    rules: { 'no-restricted-imports': 'off' },
  },
]);
