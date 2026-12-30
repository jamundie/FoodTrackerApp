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
    // jest.mock factories run before imports are bound, so they must use require()
    files: ['jest.setup.ts', '**/__tests__/**'],
    rules: { '@typescript-eslint/no-require-imports': 'off' },
  },
  {
    files: denoSharedFiles,
    rules: { 'no-restricted-imports': 'off' },
  },
]);
