## TDR-036: Integration Tests Against Local Supabase
**Date**: 2026-12-30
**Status**: Accepted
**Context**: `jest.setup.ts` mocks `lib/supabase` and `lib/trackingService` globally, so no test reached a database. Bug #24 (food and water edits silently not persisting because 001 never created UPDATE policies) passed all 395 tests (issue #36, epic #48).
**Decision**: A second Jest config (`jest.integration.config.js`, `npm run test:integration`) runs `lib/__tests__/integration/` against the Supabase CLI's local stack, using the real `@supabase/supabase-js` client and the real `lib/trackingService.ts`. Only native modules are mocked (`expo-secure-store`, `expo-file-system`, photo encryption).
- `supabase/seed.sql` creates three auth users and a fixed dataset (a timestamp tie for cursor paging; 1,050 bowel rows for one user to cross the 1,000-row export page). It runs only on `supabase db reset`; production receives migrations only.
- `globalSetup.js` refuses to run against any non-local host, because the tests write and delete rows and use the service-role key.
- Suites: `trackingService` (CRUD, windows, paging, counts, `fetchAllEntriesSince`, profile, photos), `rls` (user A cannot read, update, delete, insert-as, or reassign user B's rows in every table and the `user-photos` bucket; health reports are immutable), `policyCoverage` (wraps the client to record every table and storage operation the service performs, then compares with `pg_policies`, and checks RLS is enabled on every public table).
- New dev dependencies `pg` and `@types/pg` (policy introspection). New CI job `integration` starts Supabase with the CLI and runs the suite.
- Migration 013 adds the missing UPDATE policy on `storage.objects` for `user-photos`. `uploadPhoto` upserts, so replacing the photo on an edited entry failed with an RLS violation and the edit silently lost its new photo; the new tests found this.
- Alternatives rejected: pgTAP only (cannot exercise the real client or `trackingService` code); mocking the query builder harder (what already failed to catch #24); running against a hosted dev project (shared state, secrets in CI).
**Consequences**:
- Verified by mutation: dropping the five UPDATE policies fails six tests; dropping a policy or disabling RLS fails `policyCoverage`.
- The suite needs Docker; contributors run `supabase start` once and `supabase db reset` to restore the seed. Tests clean up their own rows, so reruns do not need a reset.
- `policyCoverage` calls every service function once, so a new `trackingService` function must be added to its `exerciseEveryServiceFunction` list.
