# Feature map

A sitemap of the app from the user's point of view. It gives humans and agents one vocabulary ("the Bristol chart info button", not "the thingy on the bowel tab") and anchors the e2e flows, which find elements by `testID`.

`lib/__tests__/featureMap.test.ts` keeps this file honest: every `testID` in `app/` and `components/` must appear here, every `testID` listed here must exist in the source, and every file path must exist. In an ID, `{name}` stands for a runtime value (an entry id, a list index, an option key).

Android exposes a React Native `testID` as the view's resource id, so a Maestro selector is `id: <testID>`.

## Navigation and global

| Feature | Where | testIDs |
| --- | --- | --- |
| Screen roots | `app/(tabs)/index.tsx`, `app/(tabs)/food.tsx`, `app/(tabs)/water.tsx`, `app/(tabs)/bowel.tsx`, `app/(tabs)/profile.tsx`, `app/(tabs)/stats.tsx` | `home-screen`, `food-screen`, `water-screen`, `bowel-screen`, `profile-screen`, `stats-screen` |
| Bottom tabs | `app/(tabs)/_layout.tsx` | `tab-home`, `tab-food`, `tab-water`, `tab-bowel`, `tab-profile`, `tab-stats` |
| Load error banner with retry | `components/LoadErrorBanner.tsx` | `load-error-banner`, `load-error-retry` |

## Auth

Signed-out users only see these screens. In dev builds with `EXPO_PUBLIC_DEV_EMAIL` and `EXPO_PUBLIC_DEV_PASSWORD` set, `AuthContext` signs in automatically and these screens are skipped.

| Feature | Where | testIDs |
| --- | --- | --- |
| Sign in | `app/(auth)/sign-in.tsx` | `signin-email-input`, `signin-password-input`, `signin-submit-button`, `signin-error`, `goto-sign-up-link` |
| Invite-only sign up | `app/(auth)/sign-up.tsx` | `signup-email-input`, `signup-password-input`, `signup-confirm-input`, `signup-submit-button`, `signup-error`, `goto-sign-in-link` |
| Sign-up confirmation ("Check your email") | `app/(auth)/sign-up.tsx` | `signup-success`, `signup-back-to-sign-in` |
| Sign out | `app/(tabs)/profile.tsx` | `sign-out-button` |

## Home

Screen: `app/(tabs)/index.tsx`.

| Feature | Where | testIDs |
| --- | --- | --- |
| Daily summary (today's calories and macros) | `components/DailySummaryCard.tsx` | `daily-summary-card` |
| Overview cards (counts, tap to open the tab) | `app/(tabs)/index.tsx` | `food-intake-button`, `water-intake-button`, `bowel-button`, `sleep-button` (disabled, "Coming Soon") |
| 7-day progress chart | `app/(tabs)/index.tsx`, `components/ProgressChart.tsx` | `progress-snapshot`, `progress-chart` |
| Recent activity | `components/RecentActivities.tsx` | `recent-activities`, `activity-row` |

## Food

Screen: `app/(tabs)/food.tsx`. State lives in `hooks/useFoodEntryForm.ts`; the edit modal reuses the same form.

| Feature | Where | testIDs |
| --- | --- | --- |
| Meal name | `components/MealInfoForm.tsx` | `meal-name-input` |
| Category picker | `components/MealInfoForm.tsx`, `components/CategoryModal.tsx` | `category-picker-button`, `category-modal`, `modal-overlay`, `category-option-{category}`, `category-modal-close` |
| Date and time slots | `components/MealInfoForm.tsx`, `components/DatePickerModal.tsx`, `components/TimePickerModal.tsx` | `date-picker-button`, `time-picker-button`, `date-today`, `date-yesterday`, `calendar-toggle-button`, `calendar-prev-month`, `calendar-next-month`, `calendar-day-{date}`, `date-picker-close`, `time-{hour}-{minute}`, `time-picker-scroll`, `time-picker-close` |
| Photo (add, preview, replace, remove) | `components/PhotoInput.tsx` | `add-photo-button`, `photo-preview`, `replace-photo-button`, `remove-photo-button` |
| AI photo analysis | `components/MealInfoForm.tsx` | `analyse-photo-button` |
| Ingredient list (edit, delete a row) | `components/IngredientForm.tsx` | `add-ingredient-button`, `edit-ingredient-{index}`, `delete-ingredient-{index}` |
| Ingredient modal (fields, save, add another) | `components/AddIngredientModal.tsx` | `ingredient-amount-input`, `ingredient-unit-{unit}`, `ingredient-calories-input`, `add-ingredient-modal-save`, `add-ingredient-modal-add-another`, `add-ingredient-modal-done`, `add-ingredient-modal-cancel` |
| Open Food Facts search | `components/FoodSearchInput.tsx` | `food-search-input`, `food-search-result-{index}`, `food-search-dismiss` |
| Barcode scan | `components/AddIngredientModal.tsx`, `components/BarcodeScannerModal.tsx` | `scan-barcode-button`, `barcode-scanner-modal`, `close-scanner` |
| Save a meal | `app/(tabs)/food.tsx` | `submit-food-entry-button` |
| History (edit, delete, load more) | `components/FoodEntriesList.tsx` | `food-entry-header-{id}`, `edit-food-entry-{id}`, `delete-food-entry-{id}`, `load-more-food` |
| Edit meal modal | `components/EditFoodEntryModal.tsx` | `edit-food-modal-save`, `edit-food-modal-cancel` |

## Water

Screen: `app/(tabs)/water.tsx`. State lives in `hooks/useWaterEntryForm.ts`. Date and time pickers are the same components and IDs as Food. The ingredient modal is the same component in `water` mode (no search or scan).

| Feature | Where | testIDs |
| --- | --- | --- |
| Entry name | `components/WaterInfoForm.tsx` | `water-entry-name-input` |
| Volume preset | `components/WaterVolumeSelector.tsx` | `volume-selector-button`, `volume-option-{presetId}` |
| Flavouring and supplements (edit, delete a row) | `components/WaterIngredientsForm.tsx` | `add-water-ingredient-button`, `edit-water-ingredient-{index}`, `delete-water-ingredient-{index}` |
| Ingredient name | `components/AddIngredientModal.tsx` | `ingredient-name-input` |
| Save a water entry | `app/(tabs)/water.tsx` | `submit-water-entry-button` |
| History (edit, delete, load more) | `components/WaterEntriesList.tsx` | `water-entry-header-{id}`, `edit-water-entry-{id}`, `delete-water-entry-{id}`, `load-more-water` |
| Edit water modal | `components/EditWaterEntryModal.tsx` | `edit-water-modal-save`, `edit-water-modal-cancel` |

## Bowel

Screen: `app/(tabs)/bowel.tsx`. State lives in `hooks/useBowelEntryForm.ts`. Date and time pickers reuse the Food components and IDs. Photo reuses `PhotoInput`.

| Feature | Where | testIDs |
| --- | --- | --- |
| Date and time buttons | `components/BowelEntryForm.tsx` | `date-picker-button`, `time-picker-button` |
| "Sensation only" toggle | `components/BowelEntryForm.tsx` | `false-alarm-toggle` |
| Bristol type, with chart help modal | `components/BowelEntryForm.tsx` | `bristol-type-{type}`, `bristol-chart-info`, `bristol-chart-modal`, `bristol-chart-close` |
| Volume, urgency, pain level | `components/BowelEntryForm.tsx` | `volume-{option}`, `urgency-{option}`, `pain-level-{level}` |
| Blood toggle | `components/BowelEntryForm.tsx` | `blood-toggle` |
| Notes | `components/BowelEntryForm.tsx` | `bowel-notes-input` |
| Log an entry | `app/(tabs)/bowel.tsx` | `submit-bowel-entry-button` |
| History (edit, delete, load more) | `components/BowelEntriesList.tsx` | `bowel-entry-header-{id}`, `edit-bowel-entry-{id}`, `delete-bowel-entry-{id}`, `load-more-bowel` |
| Edit bowel modal | `components/EditBowelEntryModal.tsx` | `edit-bowel-modal-save`, `edit-bowel-modal-cancel` |

## Profile and goals

Screen: `app/(tabs)/profile.tsx`.

| Feature | Where | testIDs |
| --- | --- | --- |
| Signed-in account | `app/(tabs)/profile.tsx` | `profile-signed-in-card` |
| Personal details | `components/ProfileForm.tsx` | `profile-name-input`, `profile-age-input`, `profile-weight-input`, `profile-height-input` |
| Daily goals (water, calories, macros) | `components/ProfileForm.tsx` | `profile-water-goal-input`, `profile-calorie-goal-input`, `profile-protein-goal-input`, `profile-carb-goal-input`, `profile-fat-goal-input` |
| Save and confirmation | `components/ProfileForm.tsx` | `profile-save-button`, `profile-saved-banner` |

## Stats

Screen: `app/(tabs)/stats.tsx`. All aggregation is `lib/insightsEngine.ts`.

| Feature | Where | testIDs |
| --- | --- | --- |
| Period selector (7 or 30 days) | `app/(tabs)/stats.tsx` | `stats-period-{days}` |
| Calories, water and macro charts | `app/(tabs)/stats.tsx` | `stats-calories-card`, `stats-water-card`, `stats-macros-card` |
| Bowel health and Bristol distribution (only with entries in the period) | `app/(tabs)/stats.tsx` | `stats-bowel-card`, `bristol-distribution-{type}` |
| Health reports: generate | `app/(tabs)/stats.tsx`, `components/HealthReportGenerator.tsx` | `stats-reports-card`, `report-period-{days}`, `generate-report-button` |
| Health reports: past reports | `components/HealthReportsList.tsx` | `report-toggle-{id}` |
| Export to Excel (.xlsx) | `app/(tabs)/stats.tsx`, `components/DataExportCard.tsx` | `stats-export-card`, `export-range-{key}`, `export-data-button`, `export-error` |
