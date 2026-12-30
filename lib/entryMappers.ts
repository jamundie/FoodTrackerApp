// Shared by the app (lib/trackingService.ts) and the generate-health-report edge function, so it
// has no React Native or Deno-specific imports and uses explicit .ts specifiers for Deno resolution.
import type { Ingredient, Unit } from '../types/ingredient.ts';
import type {
  BowelEntry,
  BowelUrgency,
  BowelVolume,
  BristolType,
  FoodCategory,
  FoodEntry,
  WaterEntry,
} from '../types/tracking.ts';

export type IngredientRow = {
  id: string;
  name: string;
  amount: number | string;
  unit: Unit;
  calories_per_100g: number | null;
  protein_per_100g?: number | null;
  carbs_per_100g?: number | null;
  fat_per_100g?: number | null;
  fiber_per_100g?: number | null;
  sugar_per_100g?: number | null;
  salt_per_100g?: number | null;
  calculated_calories: number | null;
  calculated_protein?: number | null;
  calculated_carbs?: number | null;
  calculated_fat?: number | null;
  calculated_fiber?: number | null;
};

export type FoodEntryRow = {
  id: string;
  meal_name: string;
  category: FoodCategory;
  timestamp: string;
  total_calories: number | null;
  total_protein: number | null;
  total_carbs: number | null;
  total_fat: number | null;
  total_fiber: number | null;
  photo_storage_path: string | null;
  food_ingredients: IngredientRow[] | null;
};

export type WaterEntryRow = {
  id: string;
  entry_name: string;
  timestamp: string;
  volume_preset_id: WaterEntry['volumePresetId'];
  volume_ml: number;
  total_volume: number | null;
  water_ingredients: IngredientRow[] | null;
};

export type BowelEntryRow = {
  id: string;
  timestamp: string;
  false_alarm: boolean;
  bristol_type: number | null;
  volume: string | null;
  urgency: BowelUrgency;
  has_blood: boolean;
  pain_level: number;
  notes: string | null;
  photo_storage_path: string | null;
};

export function mapIngredientRow(row: IngredientRow): Ingredient {
  const caloriesPer100g = row.calories_per_100g ?? undefined;
  const nd = {
    proteinPer100g: row.protein_per_100g ?? undefined,
    carbsPer100g: row.carbs_per_100g ?? undefined,
    fatPer100g: row.fat_per_100g ?? undefined,
    fiberPer100g: row.fiber_per_100g ?? undefined,
    sugarPer100g: row.sugar_per_100g ?? undefined,
    saltPer100g: row.salt_per_100g ?? undefined,
  };
  return {
    id: row.id,
    name: row.name,
    amount: Number(row.amount),
    unit: row.unit,
    nutritionData: caloriesPer100g !== undefined ? { caloriesPer100g, ...nd } : undefined,
    caloriesPer100g,
    calculatedCalories: row.calculated_calories ?? undefined,
    calculatedProtein: row.calculated_protein ?? undefined,
    calculatedCarbs: row.calculated_carbs ?? undefined,
    calculatedFat: row.calculated_fat ?? undefined,
    calculatedFiber: row.calculated_fiber ?? undefined,
  };
}

export function mapFoodEntryRow(row: FoodEntryRow): FoodEntry {
  return {
    id: row.id,
    mealName: row.meal_name,
    category: row.category,
    timestamp: row.timestamp,
    totalCalories: row.total_calories ?? undefined,
    totalProtein: row.total_protein ?? undefined,
    totalCarbs: row.total_carbs ?? undefined,
    totalFat: row.total_fat ?? undefined,
    totalFiber: row.total_fiber ?? undefined,
    // photo_storage_path is kept as-is; it is resolved to a decrypted local file by the hook that displays it
    photoUri: row.photo_storage_path ?? undefined,
    ingredients: (row.food_ingredients ?? []).map(mapIngredientRow),
  };
}

export function mapWaterEntryRow(row: WaterEntryRow): WaterEntry {
  return {
    id: row.id,
    entryName: row.entry_name,
    timestamp: row.timestamp,
    volumePresetId: row.volume_preset_id,
    volumeMl: row.volume_ml,
    totalVolume: row.total_volume ?? undefined,
    ingredients: (row.water_ingredients ?? []).map(mapIngredientRow),
  };
}

export function mapBowelEntryRow(row: BowelEntryRow): BowelEntry {
  return {
    id: row.id,
    timestamp: row.timestamp,
    falseAlarm: row.false_alarm,
    bristolType: row.bristol_type != null ? (row.bristol_type as BristolType) : undefined,
    volume: row.volume != null ? (row.volume as BowelVolume) : undefined,
    urgency: row.urgency,
    hasBlood: row.has_blood,
    painLevel: row.pain_level,
    notes: row.notes ?? undefined,
    photoUri: row.photo_storage_path ?? undefined,
  };
}
