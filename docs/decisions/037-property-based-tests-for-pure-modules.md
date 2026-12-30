## TDR-037: Property-Based Tests for Pure Modules
**Date**: 2026-12-30
**Status**: Accepted
**Context**: The pure modules (`foodHelpers`, `dateUtils`, the cursor-pagination merge, `exportBuilder`, `insightsEngine`) are covered by example-based tests that pass while invariants are untested: `foodHelpers` had no direct tests, and nothing checked that an export contains every entry exactly once or that cursor paging survives timestamp ties (issue #37, epic #48).
**Decision**: Add `fast-check` (new dev dependency, `^4`; v5 needs Node 22 and `.nvmrc` pins 20) and `*.property.test.ts` files next to the existing tests.
- Each property states an invariant from the issue: totals equal the sum of ingredients, macros scale linearly with quantity, slot rounding is idempotent, ISO round-trips, ids are unique, merged pages have no duplicates and stay ordered, every in-range entry is exported exactly once, correlation rates stay in [0, 1], results are stable under permutation, empty and single-day ranges work.
- The cursor-pagination merge and page-size arithmetic moved from `TrackingContext.loadMore` into `utils/pagination.ts` (`mergePage`, `nextPageLimit`) so they can be tested without rendering a provider. Behaviour is unchanged.
- Shared generators are in `test-utils/arbitraries.ts`. `jest.globalSetup.js` pins `TZ=Europe/London` so the local-time date logic runs across DST on every machine.
- Each property was checked by mutation: breaking the code under test (dropping the tie allowance, the range end, the sort, the sample-size guard, the strict window edge) fails at least one property.
- Two real bugs surfaced and are fixed:
  - `processIngredients` and `processWaterIngredients` accepted negative, `Infinity` and absurdly large typed amounts and per-100g values (the Android numeric keyboard allows `-`), producing negative calories and shrinking a water entry's total volume. Both now use `parseNonNegative` (`utils/parseNumber.ts`), which rejects negative, non-finite and values above 1,000,000.
  - `computeCorrelations` labelled a tag's source `water` or `food` depending on the order of the exposures array, so the same data could export a different `Source`. A tag exposed through food now always reports `food`.
- Alternatives rejected: snapshot tests of the export (they pin output rather than state invariants); testing the merge through `TrackingProvider` (slow, and the render adds nothing to the arithmetic); a Jest-wide `numRuns` override (default 100 is fast, 300 to 500 only where the space is large).
**Consequences**:
- `npm test` runs 69 more cases (the property files and `parseNumber`), most with 100 generated inputs each; they add about 4 seconds.
- A failing property prints a seed and a shrunk counterexample; replay with `fc.assert(..., { seed, path })`.
- New pure helpers that parse, aggregate or merge are expected to ship with a property test.
