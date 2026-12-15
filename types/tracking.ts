// Explicit .ts extension required for Deno resolution (supabase/functions/generate-health-report imports this file).
import type { Unit, Ingredient, IngredientFormData } from './ingredient.ts';
export type { Unit, Ingredient, IngredientFormData };

export type FoodEntry = {
  id: string;
  mealName: string;          // "Lasagne"
  category: FoodCategory;    // Use the FoodCategory type instead of string
  timestamp: string;         // ISO date-time
  ingredients: Ingredient[]; // list of manually entered ingredients
  totalCalories?: number;    // optional: computed based on ingredients
  totalProtein?:  number;    // g — sum of calculatedProtein across ingredients
  totalCarbs?:    number;    // g
  totalFat?:      number;    // g
  totalFiber?:    number;    // g
  photoUri?: string;         // URI of the meal photo; used for future AI (Gemini Vision) analysis
};

export type FoodCategory = 
  | "Breakfast"
  | "Lunch"
  | "Dinner"
  | "Snack"
  | "Main Dish"
  | "Side Dish"
  | "Appetizer"
  | "Dessert"
  | "Other";

export const FOOD_CATEGORIES: readonly FoodCategory[] = [
  "Breakfast",
  "Lunch", 
  "Dinner",
  "Snack",
  "Main Dish",
  "Side Dish",
  "Appetizer",
  "Dessert",
  "Other"
] as const;

export type VolumePresetId =
  | "glass"
  | "pint"
  | "wine_small"
  | "wine_standard"
  | "wine_large"
  | "cup_small"
  | "cup_regular"
  | "cup_large";

export type VolumePreset = {
  id: VolumePresetId;
  label: string;      // Full label shown in the modal picker
  shortLabel: string; // Abbreviated label shown on the trigger button
  ml: number;
};

export const VOLUME_PRESETS: readonly VolumePreset[] = [
  { id: "glass",         label: "1 Glass",              shortLabel: "Glass",    ml: 250 },
  { id: "pint",          label: "1 Pint",               shortLabel: "Pint",     ml: 568 },
  { id: "wine_small",    label: "Small Wine Glass",      shortLabel: "Sm Wine",  ml: 125 },
  { id: "wine_standard", label: "Standard Wine Glass",   shortLabel: "Std Wine", ml: 175 },
  { id: "wine_large",    label: "Large Wine Glass",      shortLabel: "Lg Wine",  ml: 250 },
  { id: "cup_small",     label: "Small Cup",             shortLabel: "Sm Cup",   ml: 150 },
  { id: "cup_regular",   label: "Regular Cup",           shortLabel: "Reg Cup",  ml: 240 },
  { id: "cup_large",     label: "Large Cup",             shortLabel: "Lg Cup",   ml: 350 },
] as const;

export type WaterEntry = {
  id: string;
  entryName: string;              // "Morning hydration", "Post-workout drink", etc.
  timestamp: string;              // ISO date-time
  ingredients: Ingredient[];      // optional: flavoring, supplements, etc.
  volumePresetId: VolumePresetId; // selected drink-size preset
  volumeMl: number;               // ml from the preset
  totalVolume?: number;           // preset ml + any ml ingredients
};

// ── Bowel movement tracking ───────────────────────────────────

/**
 * Bristol Stool Scale types 1–7.
 * 1 = separate hard lumps (severe constipation)
 * 2 = lumpy sausage (mild constipation)
 * 3 = cracked sausage (normal)
 * 4 = smooth soft sausage (normal/ideal)
 * 5 = soft blobs (lacking fibre)
 * 6 = fluffy ragged pieces (mild diarrhoea)
 * 7 = watery, no solids (severe diarrhoea)
 */
export type BristolType = 1 | 2 | 3 | 4 | 5 | 6 | 7;

export type BowelUrgency = 'none' | 'mild' | 'moderate' | 'urgent';

export type BowelVolume = 'trace' | 'little' | 'average' | 'above_average' | 'large';

export type BowelEntry = {
  id: string;
  timestamp: string;          // ISO date-time
  falseAlarm: boolean;        // sensation to go but no movement
  bristolType?: BristolType;  // absent when falseAlarm is true
  volume?: BowelVolume;       // absent when falseAlarm is true or the user left it unset
  urgency: BowelUrgency;
  hasBlood: boolean;          // always false when falseAlarm is true
  painLevel: number;          // 0–10 (0 = no pain)
  notes?: string;
  photoUri?: string;          // storage path after upload; local file:// URI before
};

export const BRISTOL_DESCRIPTIONS: Record<BristolType, string> = {
  1: 'Type 1 — Separate hard lumps',
  2: 'Type 2 — Lumpy sausage',
  3: 'Type 3 — Cracked sausage',
  4: 'Type 4 — Smooth sausage (ideal)',
  5: 'Type 5 — Soft blobs',
  6: 'Type 6 — Fluffy, ragged',
  7: 'Type 7 — Watery',
};

export const BOWEL_URGENCY_LABELS: Record<BowelUrgency, string> = {
  none: 'None',
  mild: 'Mild',
  moderate: 'Moderate',
  urgent: 'Urgent',
};

export const BOWEL_VOLUME_LABELS: Record<BowelVolume, string> = {
  trace: 'Next to none',
  little: 'Little',
  average: 'Average',
  above_average: 'Above average',
  large: 'Large',
};

export type TrackingData = {
  foodEntries: FoodEntry[];
  waterEntries: WaterEntry[];
  bowelEntries: BowelEntry[];
};

// ── Health reports ─────────────────────────────────────────────

export type HealthReport = {
  id: string;
  periodStart: string; // ISO date
  periodEnd: string;   // ISO date
  generatedAt: string; // ISO date-time
  summaryStats: Record<string, unknown>;   // shape produced by lib/insightsEngine.ts
  correlations: Record<string, unknown>[]; // shape produced by lib/insightsEngine.ts
  aiReportText: string;
  model: string;
};

export type UserProfile = {
  displayName: string;
  age?: number;
  weightKg?: number;
  heightCm?: number;
  dailyWaterGoalMl?: number;
  defaultVolumePresetId: VolumePresetId;
  // Nutrition goals — all optional; UI shows progress only when set
  dailyCalorieGoal?: number;
  dailyProteinGoal?: number;  // g
  dailyCarbGoal?:    number;  // g
  dailyFatGoal?:     number;  // g
};