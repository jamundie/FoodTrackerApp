# FoodTrackerApp — OpenCode Rules

A React Native / Expo health tracker. Primarily a **mobile app** (iOS + Android). TypeScript strict mode throughout. Data is persisted to Supabase; users authenticate with Supabase Auth.

## Project Structure

```
app/          # Expo Router file-based routes
app/(auth)/   # Auth screens: sign-in, sign-up (unauthenticated)
app/(tabs)/   # Tab screens: index (Home), food, water, profile, stats (authenticated)
components/   # UI components; tests in components/__tests__/<subfolder>
hooks/        # AuthContext, TrackingContext (global state) + form hooks
lib/          # supabase.ts (client singleton), trackingService.ts (persistence layer), exec.ts (query helper)
types/        # All domain types — import from types/tracking.ts
utils/        # Pure helpers: dateUtils, foodHelpers, waterHelpers
styles/       # StyleSheet files, one per screen/component group
constants/    # Colors.ts — light/dark palette tokens
supabase/     # migrations/ (applied by CI), functions/ (Deno edge functions)
docs/         # ARCHITECTURE.md, TECHNICAL_DECISIONS.md, TDRs
```

## Key Conventions

- **State**: React Context only (`hooks/AuthContext.tsx` for auth, `hooks/TrackingContext.tsx` for data). No Redux/Zustand.
- **Service errors**: every Supabase call in `lib/trackingService.ts` goes through `exec` / `execMaybe` / `execCount` (`lib/exec.ts`). Never swallow errors or return `[]` on failure; load failures surface as `TrackingContext.loadError`.
- **Auth**: `useAuth()` from `hooks/AuthContext.tsx`.
- **Persistence**: All Supabase calls go through `lib/trackingService.ts`; UI reaches it through hooks.
- **Architecture rules are lint rules**: import boundaries, no `useEffect` / raw timers outside `hooks/`, no inline styles, no `Date.now()`, no `any`, no swallowed errors, Skia-only charts and test locations are all in `eslint.config.js` (tested in `lib/__tests__/lintRules.test.ts`). Each error message names the fix. Do not restate them here; to add a rule, change the config and its test.
- **Checks**: `npm run lint` (zero warnings), `npm run typecheck`, `npm run format:check` and `npm test` all run in CI; a pre-commit hook runs eslint `--fix` and Prettier on staged files.
- **Routing**: Expo Router file-based. Never manually configure routes.
- **Types**: All domain types in `types/tracking.ts`. Form data types are separate from domain types.
- **Styling**: `StyleSheet.create()` in `styles/`. Use `ThemedText`/`ThemedView` over raw RN primitives.
- **Photos**: Use `expo-image-picker` for camera/library access. One photo per meal entry, stored as a URI string on `FoodEntry.photoUri`. Photo state must remain independent of ingredient state (AI analysis hook writes to ingredients only).
- **IDs and time**: `generateId()` and timestamps come from `utils/dateUtils.ts`. ISO strings for storage; `Date` objects only in UI.

## Testing

- Framework: Jest + `@testing-library/react-native`
- Component tests live in a subfolder of `components/__tests__/` (`forms/`, `lists/`, `modals/`, `screens/`, `charts/`). Screen tests for `app/(tabs)/*` go in `screens/`.
- Prefer behavioural tests over snapshots.
- **Global mocks** in `jest.setup.ts`: `lib/supabase`, `lib/trackingService`, `hooks/AuthContext`, `expo-secure-store` — tests run fully offline.
- **Async context pattern**: tests rendering `TrackingProvider` must wait for the initial `load()` to settle before asserting on state (`await waitFor(() => loading === 'ready')`).
- **Property-based tests** (`*.property.test.ts`, `fast-check`) cover pure modules; shared generators live in `test-utils/arbitraries.ts`. Add one for any new pure helper that parses input, aggregates or merges. Jest pins `TZ=Europe/London` in `jest.globalSetup.js` so local-time date logic spans DST.
- Parse user-typed numbers with `parseNonNegative` (`utils/parseNumber.ts`), never bare `parseFloat`.
- **Edge function tests** are Deno tests next to each function (`deno test --allow-env --config supabase/functions/<fn>/deno.json supabase/functions/<fn>/`; needs Deno 2). Gemini is always stubbed (`_shared/testing.ts`); Jest ignores `supabase/functions`.
- **Coverage**: `npm run test:coverage` runs in CI with a global threshold in `package.json` (`jest.coverageThreshold`), measured over `app/`, `components/`, `hooks/`, `lib/` and `utils/` including files no test loads. Raise the numbers when coverage rises; never lower them to land a change.
- Tests that render `TrackingProvider` use `renderWithTracking` (`test-utils/renderWithTracking.tsx`), which waits for the initial load so no state update lands outside `act`. The suite is expected to print no `console.error` or act warnings.
- Run tests: `npm test`
- **Integration tests** (`npm run test:integration`) hit a local Supabase with the real client and service, no global mocks: `supabase start`, then `supabase db reset` to apply migrations and `supabase/seed.sql`. They live in `lib/__tests__/integration/` and are excluded from `npm test`. A new table, policy or `trackingService` function needs a matching integration test; `policyCoverage` fails when a service operation has no RLS policy.

## Graphify — Orient Before Reading Docs

This repo has a pre-built, committed knowledge graph at `.graphify/` (`graph.json`, `GRAPH_REPORT.md`). It is refreshed manually, periodically — there is no commit hook. Refresh with `npx graphifyy@latest update . --scope all --no-description`, then commit the changed `.graphify/` files as their own `chore: refresh graphify graph` commit. Do not refresh it as part of feature commits.

**Before reading `docs/ARCHITECTURE.md`, `docs/TECHNICAL_DECISIONS.md`, or grepping across the codebase for context on existing code**, query the graph first — it's cheaper and more targeted:

```
npx graphifyy@latest summary .graphify/graph.json          # first-hop orientation: hubs, communities
npx graphifyy@latest explain "<NodeName>" --graph .graphify/graph.json   # connections for one node
npx graphifyy@latest minimal-context <file> --graph .graphify/graph.json # compact context + risk for a file
npx graphifyy@latest path <source> <target> --graph .graphify/graph.json # how two nodes connect
```

Fall back to reading full docs/source only when the graph doesn't answer the question (e.g. it lacks semantic/conceptual detail, or `check-update` shows it is stale; it may lag behind recent commits).

**If a task introduces a new pattern or concept** (new hook category, new architectural pattern, new domain type) that the graph should know about semantically — not just structurally — update `.graphify/.graphify_semantic.json` per `.opencode/skills/graphify/SKILL.md`'s incremental workflow, then re-run `extract --semantic`, before closing the task. `update` only refreshes structural (AST-derived) data; semantic authoring is a separate judgment call.

## Documentation Protocol

Documentation must be kept current as part of every feature or fix. Apply these rules **before marking a task done** — scoped to files actually touched by the change, not a full-document review pass.

### Always — every non-trivial change
- **`docs/ARCHITECTURE.md`**: Update only the sections affected by the files you changed (use `graphify affected-flows`/`review-context` to scope this). This includes component lists, data-flow diagrams, tech-stack versions, styling architecture, and known limitations. Remove stale content; do not just append.

### When a new coding pattern is introduced
- **`.github/copilot-instructions.md`**: Add or revise the relevant section (component patterns, utility conventions, testing rules, etc.) so the next feature follows the same pattern automatically.

### When a significant decision is made
TDRs live one-per-file in **`docs/decisions/NNN-slug.md`**, indexed at **`docs/TECHNICAL_DECISIONS.md`** (check that index for the next number — do not hardcode it here, it changes every time a TDR is added). Add a new file following the existing naming pattern (`NNN-slug.md`, zero-padded) and add a row to the index table:

```markdown
## TDR-XXX: [Title]
**Date**: YYYY-MM-DD
**Status**: Accepted
**Context**: Why this change was needed
**Decision**: What was decided and why; alternatives considered
**Consequences**: Trade-offs and implications
```

**A TDR is required for:**
- New external dependency added
- New screen, tab, or navigation pattern
- New global state shape (context fields added/removed/renamed)
- Data persistence introduced or changed
- New component category or test subfolder added
- Architectural pattern changed (styling, typing, ID generation, etc.)

**A TDR is NOT required for:**
- Bug fixes and refactors that don't change patterns
- Adding a new component that follows an existing pattern
- Style or copy changes

### When architecture diagrams need updating
Update or create draw.io diagrams in `docs/diagrams/` when:
- A new screen, tab, or major component is added
- Data flow through `TrackingContext` changes
- A new TDR is written that changes component relationships

Diagram files live at `docs/diagrams/*.mmd` (existing Mermaid) and `docs/diagrams/*.xml` (draw.io). Prefer draw.io XML for new diagrams — see the **draw.io Diagram Rules** section below.

### Checklist before committing a feature
- [ ] `docs/ARCHITECTURE.md` reflects the current state (no stale sections)
- [ ] `.github/copilot-instructions.md` updated if a new pattern was introduced
- [ ] TDR added to `docs/TECHNICAL_DECISIONS.md` if criteria above are met
- [ ] `AGENTS.md` updated if project structure or conventions changed
- [ ] `docs/diagrams/` updated if component structure or data flow changed

## draw.io Diagram Rules

Use this workflow when creating or updating architecture diagrams.

### Browser injection — loading XML into the live editor

`window.sb.editorUi` is the live `EditorUi` instance (not `window.App` or `window.EditorUi`).

```js
// Load XML
const ui = window.sb.editorUi;
const doc = mxUtils.parseXml(xmlString);
ui.editor.setGraphXml(doc.documentElement);

// Fit to screen after loading
window.sb.editorUi.editor.graph.fit();
```

`mxUtils` is available globally. The "Edit Diagram" textarea (Extras menu) is not accessible via DOM — always use `setGraphXml()`.

### Colour palette (IBM Carbon — colourblind-safe)

| Role | Fill | Stroke |
|---|---|---|
| Normal step | `#D0E8FF` | `#648FFF` |
| Exception / loop | `#FFF3CD` | `#FFB000` |
| Success / final | `#D6F5E3` | `#24A148` |
| Cancel / reject | `#FFD6E8` | `#DC267F` |
| Branch diamond | `#FFE0C2` | `#FE6100` |
| Panel / path (purple) | `#E8D5FF` | `#785EF0` |

### XML authoring rules

- **Z-order:** declare background panels **first** in the XML; foreground content after — later elements render on top.
- **Font size in HTML cells:** use `<span style="font-size:9px;">` inside `html=1` cells, not `<font size="9">`.
- **HTML entities in `value=`:** use `&lt;` `&gt;` `&quot;` `&amp;`; line breaks with `&lt;br&gt;`.
- **Swimlane backgrounds:** plain rectangles with `opacity=30` — avoid draw.io native swimlane containers (they add unwanted chrome).
- **Loop boxes:** plain rectangle, `fillColor=none`, coloured dashed stroke, `fontStyle=1`, `verticalAlign=top`.
- **Lifelines (sequence diagrams):** dashed edge (`dashed=1`) from actor header down to a terminal ellipse at the bottom.
- **Point-to-point edges (no attached nodes):** use `<mxPoint as="sourcePoint">` / `<mxPoint as="targetPoint">` inside `<mxGeometry>` — omit `source=` and `target=` on the cell.
- **Page size for complex diagrams:** `pageWidth="1654" pageHeight="1169"` (A3 landscape).

### QA workflow

1. Open `https://app.diagrams.net/` in Chrome.
2. Inject XML via `window.sb.editorUi.editor.setGraphXml()`.
3. Call `.fit()` to zoom to fit.
4. Take a screenshot to visually verify colours, labels, edges, z-order.
5. Save the XML to `docs/diagrams/<name>.xml`.

## MCP: Mobile Device Integration

`mobile-mcp` is configured in `opencode.json`. It connects to a running Android emulator via ADB and lets OpenCode:

- Take screenshots of the running app
- Read the full UI accessibility tree
- Tap, swipe, type, and press buttons
- List installed apps and launch/terminate them

**Prerequisites before using mobile-mcp tools:**
1. Start an Android emulator: `emulator -avd <AVD_NAME>` (or launch from Android Studio)
2. Verify ADB sees it: `adb devices`
3. Build and install the dev build: `npm run android`

Once the app is running on the emulator you can ask OpenCode to take a screenshot, inspect UI elements, or drive interactions to verify behaviour after code changes.


- Sleep and Stress tracking not yet started
- Data persists to Supabase. Migrations in `supabase/migrations/` are pushed to production by CI on merge to `main`; check the run with `gh run list --workflow supabase-migrations.yml` and `supabase migration list --linked`
- CI uses Node 18 but `.nvmrc` pins Node 20 — align before changing CI
