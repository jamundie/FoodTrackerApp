# FoodTrackerApp — Agent Instructions

A React Native / Expo health tracker. Primarily a **mobile app** (iOS + Android). TypeScript strict mode throughout. Data is persisted to Supabase; users authenticate with Supabase Auth.

This is the only agent instruction file. Prefer turning a correction into a lint rule or a test over adding prose here.

## Project Structure

```
app/          # Expo Router file-based routes
app/(auth)/   # Auth screens: sign-in, sign-up (unauthenticated)
app/(tabs)/   # Tab screens: index (Home), food, water, bowel, stats, profile (authenticated)
components/   # UI components; tests in components/__tests__/<subfolder>
hooks/        # AuthContext, TrackingContext (global state) + form and data hooks
lib/          # supabase.ts (client singleton), trackingService.ts (persistence layer), exec.ts (query helper), pure shared modules
types/        # Domain types — import from types/tracking.ts (ingredient types live in types/ingredient.ts)
utils/        # Pure helpers: dateUtils, foodHelpers, waterHelpers, photoEncryption
styles/       # StyleSheet files, one per screen/component group
constants/    # Colors.ts — light/dark palette tokens
supabase/     # migrations/ (applied by CI), functions/ (Deno edge functions: analyse-meal-photo, generate-health-report, _shared)
docs/         # ARCHITECTURE.md, FEATURES.md (feature map), TECHNICAL_DECISIONS.md, decisions/ (one TDR per file)
scripts/      # Dev tooling (graphify-check, db seed, edge function invoke + fixtures)
e2e/          # Maestro flows, subflows, DB scripts, stub server, runner (see Testing)
```

## Conventions

- **State**: React Context only (`hooks/AuthContext.tsx`, `hooks/TrackingContext.tsx`). No Redux/Zustand. Provider order in `app/_layout.tsx` is `AuthProvider` → `TrackingProvider` → `ThemeProvider`; do not reorder.
- **Persistence**: all Supabase DB, storage and edge function calls go through `lib/trackingService.ts`, and each call goes through `exec` / `execMaybe` / `execCount` (`lib/exec.ts`; use `{ expectRows: true }` for updates that must match a row). Never swallow errors or return `[]` on failure; load failures surface as `TrackingContext.loadError`. UI reaches services through hooks.
- **Mutations**: every `TrackingContext` add/update/delete goes through `runMutation` (persist first, then update state, rethrow on failure; TDR-032). Callers `await` it and `Alert.alert` on failure.
- **Entry CRUD parity**: every entry type (food, water, bowel) supports add, edit and delete. A table that needs update must ship an update RLS policy migration; without one `.update()` silently matches 0 rows.
- **Bounded loading**: never fetch unbounded history. Initial load is the last `INITIAL_LOAD_DAYS`; older entries come from `loadMore(type)`. Show totals from `counts`, not `data.*.length`. Anything needing data beyond the window (e.g. export) fetches it via `fetchAllEntriesSince`.
- **Opt-in data**: infrequently used data (e.g. `useHealthReports`) is its own hook with its own state, not part of `TrackingContext`'s boot-time `Promise.all`.
- **Types**: domain types in `types/`; form data types are separate from domain types (form numbers are strings).
- **Styling**: `StyleSheet.create()` in `styles/`. `ThemedText` / `ThemedView` over raw RN primitives.
- **Routing**: Expo Router file-based. Never configure routes manually.
- **Photos**: `expo-image-picker`, one photo per entry, `photoUri` holds a storage path once saved. Photo state stays independent of ingredient state (AI analysis writes to ingredients only). Photos are encrypted on-device before upload (`utils/photoEncryption.ts`).
- **IDs and time**: `generateId()` and timestamps come from `utils/dateUtils.ts`. ISO strings for storage, `Date` objects only in UI. A new entry's default time is `getCurrentTimeSlot()` (previous 15-minute slot, never the future).
- **Numbers**: parse user-typed numbers with `parseNonNegative` (`utils/parseNumber.ts`), never bare `parseFloat`.
- **Comments**: none by default. Add one only for a non-obvious constraint or business rule that the code cannot show. A comment that justifies a workaround is a sign to fix the cause or add a check instead.
- **Lint-enforced rules**: import boundaries, effects and timers only in hooks, no inline styles, no `Date.now()`, no `any`, no swallowed errors, Skia-only charts and test locations live in `eslint.config.js` (tested in `lib/__tests__/lintRules.test.ts`). Error messages name the fix, so they are not restated here. To add a rule, change the config and its test.
- **Checks**: `npm run lint` (zero warnings), `npm run typecheck`, `npm run format:check`, `npm run test:coverage`, Deno lint/check/tests, and integration tests all run in CI. The pre-commit hook runs `lint-staged` (eslint `--fix`, Prettier); pre-push runs `npm test`.

## Health safety and AI boundary

This app handles health data and shows AI-written reports.

- Deterministic code computes every aggregate and correlation (`lib/insightsEngine.ts`); the LLM only receives the compact computed JSON to narrate, never raw entry rows.
- Recorded blood must always yield a "see a doctor" instruction in a report. This is enforced in code (`supabase/functions/generate-health-report/safety.ts`, TDR-038), not in the prompt. Do not weaken it.
- Reports and AI photo analysis are informational. Do not add diagnostic or treatment wording.
- Gemini is only called from edge functions, through `supabase/functions/_shared/gemini.ts`. Keys come from `Deno.env` / `supabase secrets`, never `EXPO_PUBLIC_*`.

## Shared code with edge functions

Modules imported by both the app and Deno edge functions (`lib/insightsEngine.ts`, `lib/ingredientTags.ts`, `lib/entryMappers.ts`, `utils/dateUtils.ts`, `types/*`) must be dependency-free (no RN or Deno APIs) and use explicit `.ts` import specifiers. `supabase/functions` stays in `tsconfig.json`'s `exclude`. Do not use Deno's `sloppy-imports`: the Supabase edge runtime ignores it and fails at boot.

## Testing

- Jest + `@testing-library/react-native`. Prefer behavioural tests over snapshots. Component tests go in `components/__tests__/<forms|lists|modals|screens|charts>`.
- **Global mocks** in `jest.setup.ts` (`lib/supabase`, `lib/trackingService`, `hooks/AuthContext`, `expo-secure-store`, `expo-sharing`, `useRefreshOnFocus`): tests run fully offline.
- Tests that render `TrackingProvider` use `renderWithTracking` (`test-utils/renderWithTracking.tsx`) or wait for `loading === 'ready'`. The suite prints no `console.error` or act warnings.
- **Property-based tests** (`*.property.test.ts`, `fast-check`, generators in `test-utils/arbitraries.ts`) for any new pure helper that parses input, aggregates or merges. Jest pins `TZ=Europe/London`.
- **Edge function tests** are Deno tests next to each function (`deno test --allow-env --config supabase/functions/<fn>/deno.json supabase/functions/<fn>/`, Deno 2). Gemini is always stubbed (`_shared/testing.ts`).
- **Integration tests** (`npm run test:integration`) hit a local Supabase: `supabase start`, then `supabase db reset`. A new table, policy or `trackingService` function needs a matching integration test; `policyCoverage` fails when a service operation has no RLS policy.
- **Coverage** threshold is in `package.json` (`jest.coverageThreshold`). Raise it when coverage rises; never lower it to land a change.
- **E2E** (`npm run e2e`, TDR-041): Maestro flows in `e2e/flows/` on the Android emulator, against local Supabase only (the runner refuses a bundle that targets anything else). Prerequisites: emulator with the dev build installed (`npm run android`), `supabase start` and `supabase db reset`, and the local env file described in the README. A flow selects elements by `testID` from `docs/FEATURES.md`, asserts on the database or storage as well as the screen, and cleans up after itself. Run one with `npm run e2e -- e2e/flows/04-water-crud.yaml`; screenshots land in `e2e-artifacts/`. A bug fix that needs the device (picker, share sheet, edge function) gets a step in a flow.
- Every test must be able to fail. Lint rejects `expect()` on a literal, tests with no assertion, assertions inside conditionals, skipped or focused tests and matcher-less `expect`. Lint cannot prove an assertion is meaningful: break the code under test and watch the test fail.

## Dev CLIs

Local Supabase only. Use these instead of improvising commands.

- `npm run db:seed`: (re)create the `EXPO_PUBLIC_DEV_EMAIL` user with 90 days of food, water and bowel entries. Run `supabase db reset` before integration or e2e tests afterwards.
- `npm run db:reset`: `supabase db reset` (wipes local data), then seed.
- `npm run fn:invoke -- <name> scripts/fixtures/<name>.json`: call a served edge function as the dev user.

## Documentation

Docs are for judgement and history, not for restating code.

- **TDR** (`docs/decisions/NNN-slug.md` plus a row in `docs/TECHNICAL_DECISIONS.md`; check the index for the next number) for: a new dependency, screen or navigation pattern, change to context shape, persistence change, new component category or test folder, or a changed architectural pattern. Not for bug fixes, refactors, or new components that follow an existing pattern. Template: Date, Status, Context, Decision (with alternatives), Consequences.
- **`docs/FEATURES.md`**: the feature map and its `testID`s. Name features and screens as it does. Adding, removing or renaming a `testID` in `app/` or `components/` means updating it in the same change; `lib/__tests__/featureMap.test.ts` fails otherwise.
- **`docs/ARCHITECTURE.md`**: update it when you add or remove a screen, table, edge function, dependency or data flow. Delete stale text rather than appending. Do not add detail the code already shows.
- **`docs/diagrams/`**: update when component structure or `TrackingContext` data flow changes. Load the `drawio` skill (`.opencode/skills/drawio/`) before authoring draw.io XML.
- This file: update when the project structure or a convention changes.

## Graphify (optional orientation)

`.graphify/` is a generated, gitignored knowledge graph. It is not committed, so it only exists after you build it.

```
npm run graphify:check || npm run graphify:refresh   # fails if the graph is missing or built from another commit
npx graphifyy@latest summary .graphify/graph.json
npx graphifyy@latest explain "<NodeName>" --graph .graphify/graph.json
npx graphifyy@latest minimal-context <file> --graph .graphify/graph.json
```

Run the check before querying. A stale graph points at old structure, so refresh it or fall back to reading the source. Semantic authoring (`.opencode/skills/graphify/SKILL.md`) is optional and local.

## MCP: mobile device

`mobile-mcp` (configured in `opencode.json` and, for Claude Code, `.mcp.json`) drives a running Android emulator: screenshots, accessibility tree, tap/swipe/type. Start an emulator, confirm `adb devices`, and install the dev build with `npm run android` first.

## Project notes

- Sleep and stress tracking are not started (a "Coming Soon" card on Home only).
- Migrations in `supabase/migrations/` and edge functions are pushed to production by CI on merge to `main`; check with `gh run list --workflow supabase-migrations.yml` and `supabase migration list --linked`. Locally `supabase start` applies them.
