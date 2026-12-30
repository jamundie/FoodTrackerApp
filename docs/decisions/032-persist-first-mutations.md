## TDR-032: Persist-First Mutations via `runMutation`
**Date**: 2026-12-30
**Status**: Accepted
**Context**: `TrackingContext` mixed three mutation strategies: water add was optimistic with rollback, food and bowel add persisted first, and profile update was optimistic with errors swallowed. Photo upload-then-insert was duplicated, and failures on profile/water never reached the UI (issue #27, epic #48).
**Decision**: Every add, update and delete goes through one private helper, `runMutation(name, mutate)`. It is a no-op without a signed-in user, runs the service call(s), and only then updates local state, so a failed write leaves state untouched. Failures are logged and rethrown; callers surface them.
- Persist-first was chosen over optimistic-with-rollback because a `load()` resolving mid-write can overwrite an optimistic entry, and rollback logic has to be repeated per mutation.
- `updateUserProfile` now awaits the upsert before updating `userProfile` and rejects on failure. `ProfileForm` awaits `onSave`, alerts on failure and only shows "Profile saved" on success.
- `FoodEntriesList` / `WaterEntriesList` await `onDeleteEntry` and alert when it rejects; `useWaterEntryForm` now awaits `addWaterEntry`.
**Consequences**:
- Adding a water entry no longer appears instantly; it appears when the insert resolves.
- Mutations are `Promise<void>` that reject on failure. New mutations must use `runMutation` and have a success and a failure test.
