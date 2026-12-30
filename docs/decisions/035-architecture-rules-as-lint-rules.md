## TDR-035: Architecture Rules as Lint Rules
**Date**: 2026-12-30
**Status**: Accepted
**Context**: `AGENTS.md` and `.github/copilot-instructions.md` carried rules that agents kept breaking: no inline styles (broken 10 times in one day), no `Date.now()`, `useEffect` only in hooks, no raw timers, no swallowed errors, no `any`, Skia-only charts, the Supabase client confined to two files, test locations. Prose gets forgotten and drifts; a failing check does not (issues #34 and #35, epic #48).
**Decision**: Each rule becomes a lint rule in `eslint.config.js` with an error message that names the fix, and the matching prose is deleted.
- `no-restricted-imports`: Supabase client only in `lib/trackingService.ts`, `hooks/AuthContext.tsx` (and the service's test); UI never imports services; no non-Skia chart libraries; no `../` imports.
- `no-restricted-syntax`: `useEffect` / `useLayoutEffect` outside `hooks/`; `setTimeout` / `setInterval` in `components/**` and `app/**`; `Date.now()` outside `utils/dateUtils.ts` and tests; `.catch(() => [])`, `.catch(() => {})`, `.catch(() => undefined)`, `.catch(() => null)`; component tests in the root of `components/__tests__/`.
- `no-empty` and `@typescript-eslint/no-explicit-any` as errors, `react-native/no-inline-styles` (new dev dependency `eslint-plugin-react-native`).
- Because flat config replaces rather than merges a rule per file, `eslint.config.js` composes `no-restricted-imports` and `no-restricted-syntax` options from shared pieces per file group.
- `lib/__tests__/lintRules.test.ts` lints snippets against the real config. Each rule has a rejecting and an allowing case, so disabling or breaking a rule fails a test.
- Removing component effects and timers: new hooks `useDebouncedCallback`, `useTransientFlag`, `useAuthRedirect`, `useHideSplashScreen`, `useFoodSearchInput`. `AddIngredientModal` and `BarcodeScannerModal` reset on open by remounting a body component instead of an effect. The 150 ms blur-close timer in `FoodSearchInput` was a timing workaround and is gone: the result rows set a flag on `onPressIn`, and blur ignores a blur caused by pressing a result.
- `noUncheckedIndexedAccess` was evaluated and not enabled: it produces 105 errors (93 in tests), mostly `array[i]` in chart, form and test code. Worth doing as its own change.
- Alternatives rejected: a custom ESLint plugin (the selectors above are enough and stay readable in one file); banning `.catch` entirely (a logged cleanup failure, as in `utils/exportWorkbook.ts`, is legitimate); a Jest `testMatch` for test locations (it would hide misplaced tests instead of reporting them).
**Consequences**:
- Violations are now build failures (`npm run lint` is zero-warning in CI and the pre-commit hook). Intentional exceptions need a config override, which is visible in review.
- The selectors for swallowed errors cover the common spellings, not every possible one (a named handler that returns `[]` is not caught).
- Existing violations fixed in the same change: 26 inline styles, 22 `any`, 11 effect / timer / swallowed-catch sites.
