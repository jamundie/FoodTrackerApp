// Integration tests against a local Supabase (`supabase start`, seeded by `supabase db reset`).
// Uses the jest-expo preset for the Babel transform but NOT jest.setup.ts: the real Supabase client and
// the real lib/trackingService.ts are under test. Run with `npm run test:integration`.
module.exports = {
  preset: 'jest-expo',
  testEnvironment: 'node',
  roots: ['<rootDir>/lib/__tests__/integration'],
  testMatch: ['**/*.integration.test.ts'],
  globalSetup: '<rootDir>/lib/__tests__/integration/globalSetup.js',
  setupFilesAfterEnv: ['<rootDir>/lib/__tests__/integration/setup.ts'],
  moduleNameMapper: { '^@/(.*)$': '<rootDir>/$1' },
  maxWorkers: 1,
  testTimeout: 30000,
};
