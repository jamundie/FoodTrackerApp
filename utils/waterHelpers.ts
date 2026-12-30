import { Ingredient, IngredientFormData } from '@/types/ingredient';
import { WaterEntry, VolumePresetId } from '@/types/tracking';
import { generateId } from './dateUtils';
import { parseNonNegative } from './parseNumber';

/**
 * Calculates total volume from processed ingredients (for water-based drinks)
 */
export const calculateTotalVolume = (processedIngredients: Ingredient[]): number => {
  return processedIngredients.reduce((total, ingredient) => {
    // Only count liquid ingredients (ml) for total volume calculation
    if (ingredient.unit === 'ml') {
      return total + ingredient.amount;
    }
    return total;
  }, 0);
};

/**
 * Processes raw water ingredient form data into proper Ingredient objects
 */
export const processWaterIngredients = (ingredients: IngredientFormData[]): Ingredient[] => {
  const validIngredients = ingredients.filter(
    (ingredient) => ingredient.name.trim() && ingredient.amount.trim(),
  );

  return validIngredients.map((ingredient, index) => {
    const amount = parseNonNegative(ingredient.amount) ?? 0;
    const caloriesPer100g = parseNonNegative(ingredient.caloriesRef) || undefined;

    let calculatedCalories: number | undefined;
    if (caloriesPer100g && amount > 0) {
      if (ingredient.unit === 'g') {
        calculatedCalories = (amount * caloriesPer100g) / 100;
      } else if (ingredient.unit === 'ml') {
        calculatedCalories = (amount * caloriesPer100g) / 100;
      } else if (ingredient.unit === 'piece') {
        calculatedCalories = amount * caloriesPer100g;
      }
    }

    return {
      id: generateId(),
      name: ingredient.name.trim(),
      amount,
      unit: ingredient.unit,
      caloriesPer100g,
      calculatedCalories,
    };
  });
};

/**
 * Creates a complete WaterEntry object from form data
 */
export const createWaterEntry = (
  entryName: string,
  timestamp: string,
  processedIngredients: Ingredient[],
  volumePresetId: VolumePresetId,
  volumeMl: number,
): WaterEntry => {
  const ingredientVolume = calculateTotalVolume(processedIngredients);
  const totalVolume = volumeMl + ingredientVolume;

  return {
    id: generateId(),
    entryName: entryName.trim(),
    timestamp,
    ingredients: processedIngredients,
    volumePresetId,
    volumeMl,
    totalVolume,
  };
};
