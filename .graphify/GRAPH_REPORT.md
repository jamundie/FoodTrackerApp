# Graph Report - .  (2026-12-15)

## Corpus Check
- 182 files · ~96,302 words
- Verdict: corpus is large enough that graph structure adds value.

## Summary
- 816 nodes · 1433 edges · 69 communities detected
- Extraction: 100% EXTRACTED · 0% INFERRED · 0% AMBIGUOUS
- Token cost: 0 input · 0 output
- Edge kinds: contains: 557 · imports: 359 · imports_from: 274 · related_to: 177 · calls: 55 · references: 9 · reads_from: 1 · triggers: 1


## Input Scope
- Requested: all
- Resolved: all (source: cli)
- Included files: 182 · Candidates: recursive
- Excluded: 0 untracked · 0 ignored · 0 sensitive · 0 missing committed

## Graph Freshness
- Built from Git commit: `ba27a88`
- Compare this hash to `git rev-parse HEAD` before trusting freshness-sensitive graph output.
## God Nodes (most connected - your core abstractions)
1. `ThemedText()` - 22 edges
2. `FoodEntry` - 20 edges
3. `WaterEntry` - 20 edges
4. `useTracking()` - 15 edges
5. `IngredientFormData` - 13 edges
6. `aggregateDailyStats()` - 12 edges
7. `ThemedView()` - 10 edges
8. `BowelEntry` - 10 edges
9. `TrackingProvider()` - 9 edges
10. `Ingredient` - 9 edges

## Surprising Connections (you probably didn't know these)
- `loadFoodEntries()` --calls--> `applyWindow()`  [EXTRACTED]
  lib/trackingService.ts → lib/trackingService.ts  _Bridges community 44 → community 7_
- `BowelEntriesList` ----> `BowelEntry`  [EXTRACTED]
   →   _Bridges community 28 → community 15_
- `FoodEntriesList` ----> `useSignedPhotoUrl`  [EXTRACTED]
   →   _Bridges community 17 → community 28_
- `FoodEntriesList` ----> `FoodEntry`  [EXTRACTED]
   →   _Bridges community 17 → community 15_
- `RecentActivities` ----> `FoodEntry`  [EXTRACTED]
   →   _Bridges community 23 → community 15_

## Communities

### Community 0 - "Community 0"
Cohesion: 0.05
Nodes (33): EXPORT_OPTIONS, exportData, mockUseDataExport, useDataExport(), buildBowelSheet(), buildDailySummarySheet(), buildExportFilename(), buildExportSheets() (+25 more)

### Community 1 - "Community 1"
Cohesion: 0.07
Nodes (35): countRecentReports(), EntryRange, fetchBowelEntries(), fetchFoodEntries(), fetchWaterEntries(), buildPrompt(), GeminiResponse, generateReportText() (+27 more)

### Community 2 - "Community 2"
Cohesion: 0.06
Nodes (18): formatPeriod(), HealthReportsListProps, ReportCard(), AuthContext, AuthContextValue, AuthProvider(), useAuth(), useHealthReports() (+10 more)

### Community 3 - "Community 3"
Cohesion: 0.14
Nodes (12): DatePickerModalProps, localStyles, Props, localStyles, Props, TimePickerModalProps, createTimestamp(), formatDisplayDate() (+4 more)

### Community 4 - "Community 4"
Cohesion: 0.08
Nodes (23): addButton, amountInput, breakfastOption, calendarToggle, caloriesInput, categoryButton, closeButton, datePickerButton (+15 more)

### Community 5 - "Community 5"
Cohesion: 0.09
Nodes (20): CategoryModalProps, emptyMealInfo, { getByDisplayValue }, { getByTestId }, { getByText }, { getByText, getByDisplayValue }, mockMealInfo, mockProps (+12 more)

### Community 6 - "Community 6"
Cohesion: 0.09
Nodes (13): MacroBarProps, styles, ActivityEntry, RecentActivitiesProps, activities, entries, mockFoodEntry, mockWaterEntry (+5 more)

### Community 7 - "Community 7"
Cohesion: 0.13
Nodes (15): ExpoSecureStoreAdapter, supabase, analyseMealPhotoRemote(), applyWindow(), deleteWaterEntry(), DetectedIngredient, EntryQueryOptions, extractFunctionErrorMessage() (+7 more)

### Community 8 - "Community 8"
Cohesion: 0.12
Nodes (20): DATA_KEY, DEFAULT_USER_PROFILE, EMPTY_COUNTS, EMPTY_DATA, EntryType, FETCHERS, NOT_LOADING, TrackingContext (+12 more)

### Community 9 - "Community 9"
Cohesion: 0.14
Nodes (13): BowelEntriesListProps, BRISTOL_TYPES, PAIN_LEVELS, Props, URGENCY_OPTIONS, BowelFormState, defaultFormState(), useBowelEntryForm() (+5 more)

### Community 10 - "Community 10"
Cohesion: 0.13
Nodes (9): styles, HealthReportGeneratorProps, REPORT_PERIODS, ReportPeriod, ThemedView(), ThemedViewProps, Colors, useTracking() (+1 more)

### Community 11 - "Community 11"
Cohesion: 0.13
Nodes (19): ProfileForm, WaterIngredientsForm, WaterVolumeSelector, BRISTOL_DESCRIPTIONS, FOOD_CATEGORIES, VOLUME_PRESETS, useWaterEntryForm, screen/profile (+11 more)

### Community 12 - "Community 12"
Cohesion: 0.11
Nodes (16): addButton, amountInput, datePickerButton, entryNameInput, { getByPlaceholderText }, { getByPlaceholderText, getByTestId }, { getByPlaceholderText, getByTestId, getByText }, { getByTestId } (+8 more)

### Community 13 - "Community 13"
Cohesion: 0.16
Nodes (9): Collapsible(), styles, FoodEntriesListProps, LoadMoreButtonProps, styles, ThemedText(), ThemedTextProps, INGREDIENT_FIELDS (+1 more)

### Community 14 - "Community 14"
Cohesion: 0.15
Nodes (11): AddIngredientModal(), AddIngredientModalProps, blankDraft(), IngredientModalMode, localStyles, BarcodeScannerModalProps, styles, INGREDIENT_FIELDS (+3 more)

### Community 15 - "Community 15"
Cohesion: 0.21
Nodes (17): DB: bowel_entries, DB: food_entries, DB: food_ingredients, DB: health_reports, Storage: user-photos, DB: user_profiles, DB: water_entries, DB: water_ingredients (+9 more)

### Community 16 - "Community 16"
Cohesion: 0.23
Nodes (11): entry1, entry2, formData, ingredients, result, Ingredient, IngredientFormData, Unit (+3 more)

### Community 17 - "Community 17"
Cohesion: 0.18
Nodes (14): FoodEntriesList, IngredientForm, PhotoInput, useFoodEntryForm, screen/food, test/FoodEntriesList, test/FoodIntake screen, test/IngredientForm (+6 more)

### Community 18 - "Community 18"
Cohesion: 0.20
Nodes (12): manyProducts, mockFetch, productNoCalories, productNoName, validProduct, mapNutriments(), mapProduct(), OFFNutriments (+4 more)

### Community 19 - "Community 19"
Cohesion: 0.21
Nodes (9): defaultMealInfo(), entryToMealInfo(), useFoodEntryForm(), NutritionData, calculateTotalCalories(), calculateTotals(), createFoodEntry(), MacroTotals (+1 more)

### Community 20 - "Community 20"
Cohesion: 0.23
Nodes (7): WaterInfoData, WaterInfoFormProps, WaterVolumeSelectorProps, entryToWaterInfo(), useWaterEntryForm(), VolumePreset, VolumePresetId

### Community 21 - "Community 21"
Cohesion: 0.15
Nodes (11): emptyIngredients, { getByDisplayValue, getByText }, { getByPlaceholderText, getByText }, { getByTestId, getByText }, { getByText }, { getByText, getByDisplayValue }, mlButton, mockIngredients (+3 more)

### Community 22 - "Community 22"
Cohesion: 0.15
Nodes (8): TrackingProvider(), { getByDisplayValue }, mockEntry, { queryByText }, { getByDisplayValue }, mockEntry, { queryByText }, { getByTestId }

### Community 23 - "Community 23"
Cohesion: 0.18
Nodes (12): ProgressChart, RecentActivities, WaterEntriesList, useTracking, screen/home (index), test/HomeScreen, test/ProgressChart, test/RecentActivities (+4 more)

### Community 24 - "Community 24"
Cohesion: 0.17
Nodes (9): FoodSearchInputProps, styles, { findByText }, { getByPlaceholderText }, { getByPlaceholderText, findByText }, mockResult, mockSearch, onChangeText (+1 more)

### Community 25 - "Community 25"
Cohesion: 0.18
Nodes (4): MealInfoData, MealInfoFormProps, PhotoInputProps, styles

### Community 26 - "Community 26"
Cohesion: 0.23
Nodes (9): encAb, nodeCrypto, original, originalAb, payload, secureStore, decryptPhoto(), encryptPhoto() (+1 more)

### Community 27 - "Community 27"
Cohesion: 0.20
Nodes (7): days, { getByText }, mockFoodEntries, mockWaterEntries, ProgressChartProps, styles, WaterEntry

### Community 28 - "Community 28"
Cohesion: 0.18
Nodes (11): BowelEntriesList, BowelEntryForm, HealthReportGenerator, useBowelEntryForm, useSignedPhotoUrl, Pattern: ID generation, Pattern: Standalone data hook, screen/bowel (+3 more)

### Community 29 - "Community 29"
Cohesion: 0.20
Nodes (11): CategoryModal, DatePickerModal, MealInfoForm, TimePickerModal, WaterInfoForm, test/CategoryModal, test/DatePickerModal, test/MealInfoForm (+3 more)

### Community 30 - "Community 30"
Cohesion: 0.20
Nodes (8): ProfileFormProps, defaultProfile, { getByDisplayValue }, { getByTestId }, { getByTestId, queryByTestId }, mockOnSave, populatedProfile, UserProfile

### Community 31 - "Community 31"
Cohesion: 0.27
Nodes (7): analyseMealImage(), DetectedIngredient, GeminiResponse, parseIngredients(), stripFences(), ALLOWED_MIME_TYPES, RequestBody

### Community 32 - "Community 32"
Cohesion: 0.20
Nodes (9): { getAllByText }, { getByDisplayValue }, { getByTestId }, { getByText }, { getByText, getByDisplayValue }, mockIngredients, mockProps, multipleIngredients (+1 more)

### Community 33 - "Community 33"
Cohesion: 0.20
Nodes (9): btn, defaultProps, expectedPreset, { getByTestId }, { getByTestId, getAllByText, getByText }, { getByTestId, getByText }, { getByTestId, queryByText }, { getByText } (+1 more)

### Community 34 - "Community 34"
Cohesion: 0.20
Nodes (9): alertSpy, { getByTestId }, { getByText }, { getByText, getAllByText }, mockFoodEntries, onDelete, onEdit, { queryByTestId } (+1 more)

### Community 35 - "Community 35"
Cohesion: 0.20
Nodes (9): alertSpy, { getByTestId }, { getByText }, { getByText, getAllByText }, mockWaterEntries, onDelete, onEdit, { queryByTestId } (+1 more)

### Community 36 - "Community 36"
Cohesion: 0.25
Nodes (9): HealthReportsList, useAuth, useHealthReports, screen/sign-in, screen/sign-up, screen/stats, test/HealthReportsList, test/useHealthReports (+1 more)

### Community 37 - "Community 37"
Cohesion: 0.22
Nodes (8): emptyWaterInfo, { getByDisplayValue }, { getByPlaceholderText }, { getByTestId }, { getByText, getByDisplayValue }, mockProps, mockWaterInfo, { queryByText }

### Community 38 - "Community 38"
Cohesion: 0.47
Nodes (8): auth.users, on_auth_user_created, public.food_entries, public.food_ingredients, public.handle_new_user(), public.user_profiles, public.water_entries, public.water_ingredients

### Community 39 - "Community 39"
Cohesion: 0.22
Nodes (8): fs, indexPath, layoutPath, newAppDirPath, newDirPath, oldDirPath, path, root

### Community 40 - "Community 40"
Cohesion: 0.32
Nodes (8): AuthContext, TrackingContext, Pattern: Context-only state, Pattern: File-based routing, app/_layout.tsx, lib/supabase.ts, test/TrackingContext, TrackingData

### Community 41 - "Community 41"
Cohesion: 0.29
Nodes (8): generate-health-report/gemini.ts, Pattern: AI/deterministic compute boundary, Pattern: Cross-runtime shared module, test/ingredientTags, test/insightsEngine, BristolType, lib/ingredientTags.ts, lib/insightsEngine.ts

### Community 42 - "Community 42"
Cohesion: 0.25
Nodes (7): alertActions, { getByTestId }, { getByText }, libraryAction, mockOnPhotoRemove, mockOnPhotoSelect, { queryByTestId }

### Community 43 - "Community 43"
Cohesion: 0.39
Nodes (7): analyseMealPhoto(), GeminiIngredient, GeminiResponse, mimeTypeFromUri(), parseIngredients(), stripFences(), uriToBase64()

### Community 44 - "Community 44"
Cohesion: 0.25
Nodes (4): fetchEntryCounts(), fetchFoodEntries(), loadFoodEntries(), { getByTestId }

### Community 45 - "Community 45"
Cohesion: 0.25
Nodes (7): { getAllByText }, { getByTestId }, { getByText }, { getByText, queryByText }, mockProps, { queryByText }, timeOptions

### Community 46 - "Community 46"
Cohesion: 0.29
Nodes (6): { getByTestId }, { getByTestId, getByText }, { getByTestId, queryByTestId }, { getByText }, mockProps, { queryByText }

### Community 47 - "Community 47"
Cohesion: 0.40
Nodes (4): { getByTestId }, { getByText }, { getByText, getByTestId }, mockPush

### Community 48 - "Community 48"
Cohesion: 0.50
Nodes (4): ThemedText, ThemedView, constants/Colors.ts, useThemeColor

### Community 49 - "Community 49"
Cohesion: 0.50
Nodes (2): WaterEntriesListProps, VOLUME_PRESETS

### Community 50 - "Community 50"
Cohesion: 0.50
Nodes (1): styles

### Community 51 - "Community 51"
Cohesion: 0.67
Nodes (2): { defineConfig }, expoConfig

### Community 52 - "Community 52"
Cohesion: 1.00
Nodes (2): config, { getDefaultConfig }

### Community 53 - "Community 53"
Cohesion: 1.00
Nodes (2): auth.users, public.bowel_entries

### Community 54 - "Community 54"
Cohesion: 1.00
Nodes (2): auth.users, public.health_reports

### Community 59 - "Community 59"
Cohesion: 1.00
Nodes (1): authStyles

### Community 60 - "Community 60"
Cohesion: 1.00
Nodes (1): bowelStyles

### Community 61 - "Community 61"
Cohesion: 1.00
Nodes (1): profileStyles

### Community 62 - "Community 62"
Cohesion: 1.00
Nodes (1): statsStyles

### Community 63 - "Community 63"
Cohesion: 1.00
Nodes (1): waterStyles

### Community 65 - "Community 65"
Cohesion: 1.00
Nodes (1): Collapsible

### Community 66 - "Community 66"
Cohesion: 1.00
Nodes (1): PlaceholderCircle

### Community 67 - "Community 67"
Cohesion: 1.00
Nodes (1): TabBarIcon

### Community 68 - "Community 68"
Cohesion: 1.00
Nodes (1): AGENTS.md

### Community 69 - "Community 69"
Cohesion: 1.00
Nodes (1): docs/ARCHITECTURE.md

### Community 70 - "Community 70"
Cohesion: 1.00
Nodes (1): docs/TECHNICAL_DECISIONS.md

### Community 71 - "Community 71"
Cohesion: 1.00
Nodes (1): useColorScheme

### Community 79 - "Community 79"
Cohesion: 1.00
Nodes (1): app/(auth)/_layout.tsx

### Community 80 - "Community 80"
Cohesion: 1.00
Nodes (1): app/(tabs)/_layout.tsx

## Knowledge Gaps
- **303 isolated node(s):** `Period`, `BRISTOL_COLORS`, `SHORT_DAYS`, `BarChartProps`, `styles` (+298 more)
  These have ≤1 connection - possible missing edges or undocumented components.
- **Thin community `Community 49`** (2 nodes): `WaterEntriesListProps`, `VOLUME_PRESETS`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `Community 50`** (1 nodes): `styles`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `Community 51`** (2 nodes): `{ defineConfig }`, `expoConfig`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `Community 52`** (2 nodes): `config`, `{ getDefaultConfig }`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `Community 53`** (2 nodes): `auth.users`, `public.bowel_entries`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `Community 54`** (2 nodes): `auth.users`, `public.health_reports`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `Community 59`** (1 nodes): `authStyles`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `Community 60`** (1 nodes): `bowelStyles`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `Community 61`** (1 nodes): `profileStyles`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `Community 62`** (1 nodes): `statsStyles`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `Community 63`** (1 nodes): `waterStyles`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `Community 65`** (1 nodes): `Collapsible`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `Community 66`** (1 nodes): `PlaceholderCircle`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `Community 67`** (1 nodes): `TabBarIcon`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `Community 68`** (1 nodes): `AGENTS.md`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `Community 69`** (1 nodes): `docs/ARCHITECTURE.md`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `Community 70`** (1 nodes): `docs/TECHNICAL_DECISIONS.md`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `Community 71`** (1 nodes): `useColorScheme`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `Community 79`** (1 nodes): `app/(auth)/_layout.tsx`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `Community 80`** (1 nodes): `app/(tabs)/_layout.tsx`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `FoodEntry` connect `Community 1` to `Community 27`, `Community 3`, `Community 13`, `Community 6`, `Community 8`, `Community 19`, `Community 0`, `Community 7`, `Community 34`, `Community 22`, `Community 44`, `Community 16`?**
  _High betweenness centrality (0.027) - this node is a cross-community bridge._
- **Why does `WaterEntry` connect `Community 27` to `Community 3`, `Community 6`, `Community 49`, `Community 1`, `Community 8`, `Community 20`, `Community 0`, `Community 7`, `Community 35`, `Community 22`, `Community 44`, `Community 16`?**
  _High betweenness centrality (0.023) - this node is a cross-community bridge._
- **Why does `ThemedText()` connect `Community 13` to `Community 10`, `Community 14`, `Community 9`, `Community 0`, `Community 2`, `Community 25`, `Community 30`, `Community 49`, `Community 20`, `Community 3`?**
  _High betweenness centrality (0.018) - this node is a cross-community bridge._
- **What connects `Period`, `BRISTOL_COLORS`, `SHORT_DAYS` to the rest of the system?**
  _303 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Community 0` be split into smaller, more focused modules?**
  _Cohesion score 0.0544464609800363 - nodes in this community are weakly interconnected._
- **Should `Community 1` be split into smaller, more focused modules?**
  _Cohesion score 0.07102040816326531 - nodes in this community are weakly interconnected._
- **Should `Community 2` be split into smaller, more focused modules?**
  _Cohesion score 0.06090808416389812 - nodes in this community are weakly interconnected._