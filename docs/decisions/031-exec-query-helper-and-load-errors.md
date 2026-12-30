## TDR-031: Single `exec()` Query Helper and Surfaced Load Errors
**Date**: 2026-12-30
**Status**: Accepted
**Context**: `lib/trackingService.ts` handled Supabase errors three ways: fetchers swallowed them (`.catch(() => [])`, `if (error) return []`), child deletes ignored them, and most writes threw. A network or RLS failure on load looked like "no entries", and agents copied whichever pattern was nearest (issue #26, epic #48).
**Decision**: Every Supabase call in `trackingService.ts` goes through `lib/exec.ts`.
- `exec(operation, query, { expectRows? })` awaits a query, storage or function call and throws a `ServiceError` (`operation`, `code`, message `"<operation> failed: <detail>"`) on `error`. `expectRows` also throws when the result is null or empty, which catches RLS silently matching zero rows on update. For edge function failures it reads the real reason from the response body.
- `execMaybe` is for `.maybeSingle()` reads where no row is valid (`fetchUserProfile`); `execCount` is for head-only count queries.
- Fetchers (`fetch*`, `fetchEntryCounts`) throw instead of resolving to `[]` / `0` / `null`.
- `TrackingContext` exposes `loadError` and `retryLoad()`. The initial load and `loadMore` set `loadError`; a success clears it. Loaded data is kept when a page fails. `components/LoadErrorBanner.tsx` renders it with a Retry button in the tabs layout, so it shows on every tab.
- `useHealthReports` exposes `error`, shown in the Stats Health Reports section.
- The "safety net" child deletes were removed: `food_ingredients` / `water_ingredients` have `on delete cascade` (`001_initial_schema.sql`).
- Photo helpers keep their documented contracts: `uploadPhoto` and `getDecryptedPhotoUri` still return `null` on failure (callers handle it), and `deletePhoto` stays best-effort. They log through `exec`'s error rather than swallowing silently.
**Consequences**:
- Supersedes the TDR-030 note that entry fetchers resolve to `[]` on error: a failed page now sets `loadError` and the "Load more" button remains for retry.
- `useTracking()` gains `loadError` and `retryLoad` (new context shape).
- `updateUserProfile` and `addWaterEntry` still catch and log write failures locally; changing their UX is out of scope here (#27 covers mutation strategy).
