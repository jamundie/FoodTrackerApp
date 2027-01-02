# Food Tracker App

A mobile-first app for tracking food and water intake, with progress snapshots and future AI-driven insights.

## ✨ Key Features

### 🍽️ Advanced Food Entry System
- **Smart Date/Time Selection**: Intuitive dual-picker with expandable calendar interface
- **Quick Access**: "Today" and "Yesterday" shortcuts for rapid meal logging
- **Precise Calendar Control**: Navigate any past date with visual indicators
- **Structured Time Slots**: 15-minute intervals for accurate meal timing
- **Dynamic Ingredient Management**: Add/remove ingredients with unit selection (g, ml, pieces)
- **Automatic Calorie Calculation**: Real-time computation based on nutritional data
- **Category Classification**: Pre-defined meal categories with type safety
- **Form Validation**: Comprehensive input validation with user-friendly error messages

### 🧭 Navigation & UX
- **Tab-Based Navigation**: Intuitive access to Food, Water, Stats, and Dashboard
- **Themed Components**: Consistent design system across the app
- **Recent Entries**: Quick overview of latest meal logs
- **Form Reset**: Clean slate after each successful entry

### 🏗️ Technical Excellence
- **Full TypeScript**: Complete type safety with strict compilation
- **Context API State**: Efficient global state management
- **Custom Hooks**: Reusable business logic encapsulation
- **Comprehensive Testing**: Unit and integration test coverage
- **Performance Optimized**: Native builds with Skia graphics

## 🏗️ Architecture Overview

### Tech Stack
- **Framework**: React Native with Expo SDK 53
- **Navigation**: Expo Router (file-based routing)
- **Backend**: Supabase (Postgres + RLS + private object storage + Auth)
- **State Management**: React Context API with custom hooks
- **UI Components**: Custom themed components with React Native StyleSheet
- **Charts & Visualization**: @shopify/react-native-skia for high-performance graphics
- **TypeScript**: Full type safety across the application

### Key Design Decisions

1. **File-based Routing**: Using Expo Router for intuitive navigation structure
2. **Context over Redux**: Lightweight state management for this scale of app
3. **Native Performance**: Skia for charts ensures 60fps animations
4. **Type Safety**: Full TypeScript implementation for better developer experience
5. **Component Isolation**: Clear separation between UI, logic, and styling
6. **Persistence via Supabase**: All data stored in Postgres with RLS; meal photos in a private storage bucket

📖 **For detailed architecture documentation, see [docs/](./docs/)**

## 📚 Documentation

- **[Architecture Overview](./docs/ARCHITECTURE.md)** - Complete technical architecture with diagrams
- **[Feature Documentation](./docs/FEATURES.md)** - Comprehensive user-facing feature guide
- **[Technical Decisions](./docs/TECHNICAL_DECISIONS.md)** - Decision records and rationale  
- **[Diagrams](./docs/diagrams/)** - System overview and component hierarchy
- **[Documentation Index](./docs/README.md)** - Navigation guide for all docs

---

## 🚀 Get Started

### ⚙️ Requirements

- Node.js 18 or 20
- Android Studio with emulator configured (for Android builds)
- Java 17 on your PATH
- Expo CLI (bundled via `npx expo`)
- A [Supabase](https://supabase.com) project (free tier is sufficient)

### 1. Install Dependencies

```bash
npm install
```

### 2. Configure Environment

Copy the example env file and fill in your values:

```bash
cp .env.example .env.local
```

Open `.env.local` and set:

```
EXPO_PUBLIC_SUPABASE_URL=https://<your-project-ref>.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=<your-anon-key>
```

Both values are available in your Supabase project under **Settings → API**.

### 3. Run the Database Migration

For local development, `supabase start` applies every file under `supabase/migrations/` plus `supabase/seed.sql`. To use a hosted project instead, run the files in numeric order in its **SQL Editor**, starting with:

```
supabase/migrations/001_initial_schema.sql
```

This creates the `food_entries`, `water_entries`, and `user_profiles` tables, enables RLS, and creates the private `meal-photos` storage bucket.

Migrations pushed to `main` are applied automatically to the production Supabase project via `.github/workflows/supabase-migrations.yml` (using the Supabase CLI's `db push`) — manual SQL Editor runs are only needed for local/first-time setup. See that workflow file for the required repo secrets.

### 3a. Edge Functions (health reports, meal photo analysis)

`supabase/functions/generate-health-report` and `supabase/functions/analyse-meal-photo` require the Supabase CLI and Docker (for local testing via `supabase functions serve`). It reads the Gemini key from an **Edge Function secret**, not `EXPO_PUBLIC_GEMINI_API_KEY`:

```bash
# Local dev — create supabase/functions/.env (gitignored) with:
GEMINI_API_KEY=your-gemini-key
supabase start
supabase functions serve --env-file supabase/functions/.env

# Production — set the secret on the linked project once:
supabase secrets set GEMINI_API_KEY=your-gemini-key
```

### 4. Dev Auto-Sign-In (optional but recommended)

To skip the sign-in screen on every dev build, create a Supabase Auth user once (via the Supabase Dashboard → Authentication → Users → Add user → Create new user), then add their credentials to `.env.local`:

```
EXPO_PUBLIC_DEV_EMAIL=dev@example.com
EXPO_PUBLIC_DEV_PASSWORD=your-dev-password
```

When `__DEV__` is `true` and these vars are set, `AuthContext` signs in automatically on startup.

> These vars are ignored in production builds. Never commit `.env.local`.

### 5. Run the App

**Daily development** uses two terminals:

**Terminal 1 — start Metro:**
```bash
npm run dev
```
Attempts to set the ADB reverse tunnel (`tcp:8081`), then starts Metro with a cleared cache. The tunnel step is non-fatal — Metro starts even if no emulator is running yet. Leave Metro running.

> **If you start the emulator after Metro is already running**, set the tunnel manually before running `npm run android`:
> ```bash
> adb reverse tcp:8081 tcp:8081
> ```

**Terminal 2 — build and install the APK:**
```bash
npm run android
```
This builds and installs the APK without starting a second Metro instance (`--no-bundler`). Run this once after `npm run dev` is up; re-run it only when you add a new native dependency.

> **Tip**: After the APK is installed you rarely need to rebuild. For JS-only changes, Metro hot-reloads automatically — just keep Terminal 1 running.

**Other scripts:**

| Command | When to use |
|---|---|
| `npm run dev` | Daily — sets ADB reverse + starts Metro with `--clear` |
| `npm run android` | Builds/installs the APK (run once, or after native dep changes) |
| `npm start` | Starts Metro only (no ADB reverse, no `--clear`) |

### 5b. End-to-end tests (Maestro)

`npm run e2e` drives the app on an Android emulator through the core journeys (sign in, meal with photo, ingredient search and AI analysis, water, bowel, health report, export) and checks the database and storage as well as the screen. It only ever runs against a **local** Supabase.

One-off setup:

```bash
brew tap mobile-dev-inc/tap && brew install mobile-dev-inc/tap/maestro
supabase start && supabase db reset          # local stack plus seed users
npm run android                              # installs the dev build on a running emulator
```

Create a gitignored `.env.development.local` in the project root. Expo reads it before `.env.local`, so your hosted settings are left alone. Use the local values from `supabase status -o env`:

```
EXPO_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321
EXPO_PUBLIC_SUPABASE_ANON_KEY=<ANON_KEY>
EXPO_PUBLIC_DEV_EMAIL=alice@example.test
EXPO_PUBLIC_DEV_PASSWORD=password123
```

Then run `npm run e2e` (about 7 minutes), or one flow: `npm run e2e -- e2e/flows/04-water-crud.yaml`. The runner starts the stub server for Open Food Facts and Gemini, serves the edge functions against it, starts Metro, and stops if the served bundle points anywhere but a local Supabase. Screenshots (`e2e-artifacts/maestro/**/takeScreenshot/`), logs and a JUnit report (`e2e-artifacts/report.xml`) are the artefacts to review. CI also runs them on pull requests (`.github/workflows/e2e.yml`); that check does not block merging, and it comments the results with a link to the screenshots.

### 5c. Dev data and edge function CLIs

These only ever talk to the local Supabase reported by `supabase status`. The dev user comes from `EXPO_PUBLIC_DEV_EMAIL` / `EXPO_PUBLIC_DEV_PASSWORD`.

```bash
npm run db:seed    # dev user plus 90 days of entries; safe to re-run
npm run db:reset   # wipes the local database, then seeds
supabase functions serve --env-file supabase/functions/.env   # in another terminal
npm run fn:invoke -- generate-health-report scripts/fixtures/generate-health-report.json
npm run fn:invoke -- analyse-meal-photo scripts/fixtures/analyse-meal-photo.json
```

Integration and e2e tests need the unseeded fixtures, so run `supabase db reset` before them; both stop with a message if seeded data is present.

In fixtures, `{{daysAgo:N}}` becomes a date and `{{base64:path}}` inlines a file.

### 5a. Deploy to a Physical Device (EAS Build)

Standalone Android APKs are built in the cloud with EAS (`preview` profile in `eas.json`, internal distribution). The project is linked to `@james.mundie/FoodTrackerApp`. `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY` are stored as secret EAS env vars in the `development`, `preview` and `production` environments, so `.env.local` is not needed for EAS builds. The signing keystore is managed by EAS, so each new build installs over the previous one without uninstalling.

**One-off prerequisites:** `eas-cli` installed (`npm install -g eas-cli`) and logged in (`eas whoami` should print `james.mundie`).

**Steps:**

1. **Commit and merge.** EAS builds from the committed Git state, not the working tree. Check `git status` is clean and you are on the commit you want to ship (usually latest `main`).
2. **Apply database migrations first.** If the change includes a new `supabase/migrations/*.sql`, confirm it is on production before installing, otherwise the new build can fail against the old schema:
   ```bash
   supabase migration list --linked      # Local and Remote columns should match
   supabase db push --linked --dry-run   # shows what is pending
   supabase db push --linked             # applies it
   ```
   CI does this on push to `main` (`.github/workflows/supabase-migrations.yml`, `db push --linked --yes`), but check its result with `gh run list --workflow supabase-migrations.yml`. It failed on the Phase 1 and 2 merges because the CLI prompted for confirmation without a TTY, leaving 011 and 012 unapplied until they were pushed by hand.
3. **Check edge functions deployed.** A push to `main` that touches them or their shared modules deploys them (`.github/workflows/supabase-functions.yml`); confirm with `gh run list --workflow supabase-functions.yml`.
4. **Optionally bump `version`** in `app.json` to tell builds apart. `versionCode` is not auto-incremented (`eas.json` has no `appVersionSource`/`autoIncrement`), so successive builds can share version `1.0.0` / code `1`. They still install over each other here because the keystore is the same.
5. **Start the build:**
   ```bash
   eas build --platform android --profile preview
   ```
   Add `--no-wait` to return immediately. It takes roughly 25 minutes including queue time. Follow progress with:
   ```bash
   eas build:view <build-id>      # status, and the APK URL once finished
   eas build:list --platform android --limit 5
   ```
6. **Install on the phone.** Either:
   - Open the build page (`https://expo.dev/accounts/james.mundie/projects/FoodTrackerApp/builds/<build-id>`) and use the **Install** button at the top right, which shows a QR code; or
   - Open the `Application Archive URL` from `eas build:view` in the phone's browser; or
   - Generate a QR code for that URL: `npx qrcode -o /tmp/apk-qr.png -w 600 "<apk-url>" && open /tmp/apk-qr.png`, then scan it with the phone camera.

   Android may ask you to allow installs from your browser/camera app and warn about an unknown source. That is expected for internal-distribution builds.

**Notes:**

- A JS-only change still needs a new EAS build for a standalone install. Metro hot reload only applies to the local dev build (section 5).
- `android/` is gitignored and regenerated by EAS from `app.json`. Native config belongs in `app.json` and its plugins.
- The Android package is still the Expo placeholder `com.anonymous.FoodTrackerApp`. Changing it creates a different app on the device.
- Keep `--linked` on `db push` (recent CLI versions default to the local Docker stack without it) and `--yes` in CI (the CLI refuses to apply without a TTY otherwise).

### 6. Troubleshooting

**App can't connect to Metro / shows "Unable to connect to Metro"**

The emulator needs a reverse tunnel to reach Metro on your host machine:
```bash
adb reverse tcp:8081 tcp:8081
```
`npm run dev` does this automatically, but if you started Metro another way, run it manually.

**Stale bundle / app shows old code**

Stop Metro and restart with:
```bash
npm run dev
```

**App launched but shows sign-in screen despite dev credentials being set**

The bundle may be cached from before the env vars were set. Stop Metro, clear, and restart:
```bash
npm run dev
```

**After adding a native dependency, the app crashes on launch**

Run a clean rebuild:
```bash
cd android && ./gradlew clean && cd ..
npm run android
```

For other environment or dependency issues:
```bash
npx expo-doctor
```

### 🛠 Additional Notes

- Native `android/` folder is included for local Android builds
- Charts use `react-native-skia`, requiring native builds — not supported in Expo Go
- For iOS development, Xcode setup is required
- `.nvmrc` pins Node 20; CI reads it, so local and CI Node versions match
