## TDR-034: UI Import Boundary and Open Food Facts Hooks
**Date**: 2026-12-30
**Status**: Accepted
**Context**: `AGENTS.md` says data access goes through Context and services, but `FoodSearchInput` and `BarcodeScannerModal` called `lib/openFoodFactsService` directly, while `useHealthReports` and `useDataExport` (hooks) call `trackingService`. The rule was prose only, so there was no way to tell a violation from a deliberate exception (issue #30, epic #48).
**Decision**: One rule, enforced by lint: **components and screens never import `lib/` network or persistence services; they use a hook.**
- `components/**` and `app/**` (excluding tests) may not import `@/lib/supabase`, `@/lib/trackingService`, `@/lib/openFoodFactsService` or `@/lib/geminiService` (`no-restricted-imports` in `eslint.config.js`). Hooks may; this keeps the existing "Standalone Data Hooks" pattern (`useHealthReports`, `useDataExport`) valid.
- New hooks: `useFoodSearch` (debounce stays in the component; the hook owns results, loading, error and the stale-response guard) and `useBarcodeLookup`.
- `FoodSearchResult` moved to `types/ingredient.ts` (re-exported from `openFoodFactsService` for compatibility) so components can type against it without importing the service.
- Pure helpers (`lib/insightsEngine`, `lib/exportBuilder`) are not network or persistence code and stay importable by UI.
- Alternative rejected: formally allowing components to call `openFoodFactsService`. It is a third-party network call with error and stale-response handling, which is hook territory, and it left the boundary rule with exceptions that agents would copy.
**Consequences**:
- Tests that exercise `FoodSearchInput` and `BarcodeScannerModal` still mock `@/lib/openFoodFactsService`, which now sits behind the hooks.
- Adding a new service means adding a hook and a line to the restricted list.
