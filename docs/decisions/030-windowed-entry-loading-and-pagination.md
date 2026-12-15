## TDR-030: Windowed Entry Loading with "Load more" Pagination
**Date**: 2026-12-15
**Status**: Accepted
**Context**: `TrackingContext` fetched every food, water and bowel entry (with ingredients joined) on sign-in. Payload and parse time grew with history and slowed the app (issue #16). Several consumers rely on in-memory data: Home (today's summary, 7-day chart, recent activity, card totals), Stats (7/30-day charts) and the XLSX export (up to all time).
**Decision**: Load a recent window up front and page older data in on demand.
- **Initial load:** entries from the last `INITIAL_LOAD_DAYS` (30) local days, via a `since` filter on the existing `(user_id, timestamp desc)` indexes. This fully covers every in-memory consumer except "All time" export.
- **Pagination:** the Food, Water and Bowel lists show a "Load more" button while `hasMore[type]` is true. `loadMore(type)` fetches `PAGE_SIZE` (20) older entries using an inclusive `until` timestamp cursor (the oldest fetched timestamp) and dedupes by id, so rows sharing a timestamp across a page boundary are neither skipped nor duplicated. A cursor was chosen over offset so entries added or deleted during the session cannot shift pages.
- **Totals:** `fetchEntryCounts` runs three head-only `count: 'exact'` queries at load. `counts` (totals) and `hasMore` are context fields; Home cards and list headings show totals, and add/delete adjust them locally.
- **Export:** `useDataExport` no longer reads `TrackingContext.data`. It calls `fetchAllEntriesSince`, which pages through the requested range 1000 rows at a time and throws on any failure so an export is never silently truncated. This supersedes the "built from `useTracking().data`" note in TDR-029.
- **Alternatives rejected:** a fixed "latest 20" initial load (breaks the 30-day Stats view, the 7-day chart and today's summary unless each fetches separately); infinite scroll (the lists live inside a parent `ScrollView`, so a virtualised list would need a layout rework); offset paging (unstable under concurrent inserts).
**Consequences**:
- `TrackingContext` gains `counts`, `hasMore`, `loadingMore` and `loadMore`; `data` now means "loaded window", not "all history".
- `fetchFoodEntries`, `fetchWaterEntries` and `fetchBowelEntries` take optional `{ since, until, limit, offset }`. They still resolve to `[]` on error, so a failed page is indistinguishable from an empty one (a retry is possible via the button).
- Entries older than the window are not reflected in Home/Stats aggregates unless loaded via "Load more"; Stats periods are capped at 30 days so this does not affect displayed values.
- The Bowel list previously showed only 5 entries; it now shows every loaded entry.
- Counts are fetched once at sign-in; changes made on another device appear after the next sign-in.
