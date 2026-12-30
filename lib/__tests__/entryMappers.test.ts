import {
  mapBowelEntryRow,
  mapFoodEntryRow,
  mapIngredientRow,
  mapWaterEntryRow,
  type BowelEntryRow,
  type FoodEntryRow,
  type IngredientRow,
  type WaterEntryRow,
} from '@/lib/entryMappers';

const ingredientRow: IngredientRow = {
  id: 'i1',
  name: 'Oats',
  amount: '40.5',
  unit: 'g',
  calories_per_100g: 370,
  protein_per_100g: 13,
  carbs_per_100g: 60,
  fat_per_100g: 7,
  fiber_per_100g: 10,
  sugar_per_100g: 1,
  salt_per_100g: 0.01,
  calculated_calories: 150,
  calculated_protein: 5,
  calculated_carbs: 24,
  calculated_fat: 3,
  calculated_fiber: 4,
};

describe('mapIngredientRow', () => {
  it('maps every column and coerces the numeric amount', () => {
    expect(mapIngredientRow(ingredientRow)).toEqual({
      id: 'i1',
      name: 'Oats',
      amount: 40.5,
      unit: 'g',
      nutritionData: {
        caloriesPer100g: 370,
        proteinPer100g: 13,
        carbsPer100g: 60,
        fatPer100g: 7,
        fiberPer100g: 10,
        sugarPer100g: 1,
        saltPer100g: 0.01,
      },
      caloriesPer100g: 370,
      calculatedCalories: 150,
      calculatedProtein: 5,
      calculatedCarbs: 24,
      calculatedFat: 3,
      calculatedFiber: 4,
    });
  });

  it('omits nutritionData when the row has no calorie reference', () => {
    const mapped = mapIngredientRow({
      id: 'i2',
      name: 'Water',
      amount: 250,
      unit: 'ml',
      calories_per_100g: null,
      calculated_calories: null,
    });
    expect(mapped.nutritionData).toBeUndefined();
    expect(mapped.caloriesPer100g).toBeUndefined();
    expect(mapped.calculatedCalories).toBeUndefined();
  });
});

describe('mapFoodEntryRow', () => {
  const row: FoodEntryRow = {
    id: 'f1',
    meal_name: 'Porridge',
    category: 'Breakfast',
    timestamp: '2025-08-04T07:00:00.000Z',
    total_calories: 300,
    total_protein: null,
    total_carbs: null,
    total_fat: null,
    total_fiber: null,
    photo_storage_path: 'u1/f1.enc',
    food_ingredients: [ingredientRow],
  };

  it('maps columns, nulls to undefined, and nested ingredients', () => {
    const entry = mapFoodEntryRow(row);
    expect(entry).toMatchObject({
      id: 'f1',
      mealName: 'Porridge',
      category: 'Breakfast',
      totalCalories: 300,
      totalProtein: undefined,
      photoUri: 'u1/f1.enc',
    });
    expect(entry.ingredients).toHaveLength(1);
    expect(entry.ingredients[0].name).toBe('Oats');
  });

  it('treats a missing ingredient join as an empty list', () => {
    expect(mapFoodEntryRow({ ...row, food_ingredients: null }).ingredients).toEqual([]);
  });
});

describe('mapWaterEntryRow', () => {
  it('maps columns and nested ingredients', () => {
    const row: WaterEntryRow = {
      id: 'w1',
      entry_name: 'Morning',
      timestamp: '2025-08-04T08:00:00.000Z',
      volume_preset_id: 'glass',
      volume_ml: 250,
      total_volume: null,
      water_ingredients: [ingredientRow],
    };
    expect(mapWaterEntryRow(row)).toMatchObject({
      id: 'w1',
      entryName: 'Morning',
      volumePresetId: 'glass',
      volumeMl: 250,
      totalVolume: undefined,
    });
    expect(mapWaterEntryRow(row).ingredients).toHaveLength(1);
  });
});

describe('mapBowelEntryRow', () => {
  const row: BowelEntryRow = {
    id: 'b1',
    timestamp: '2025-08-04T09:00:00.000Z',
    false_alarm: false,
    bristol_type: 4,
    volume: 'average',
    urgency: 'mild',
    has_blood: true,
    pain_level: 3,
    notes: 'note',
    photo_storage_path: null,
  };

  it('maps every column', () => {
    expect(mapBowelEntryRow(row)).toEqual({
      id: 'b1',
      timestamp: '2025-08-04T09:00:00.000Z',
      falseAlarm: false,
      bristolType: 4,
      volume: 'average',
      urgency: 'mild',
      hasBlood: true,
      painLevel: 3,
      notes: 'note',
      photoUri: undefined,
    });
  });

  it('leaves Bristol type and volume undefined when not recorded (false alarm)', () => {
    const entry = mapBowelEntryRow({ ...row, bristol_type: null, volume: null });
    expect(entry.bristolType).toBeUndefined();
    expect(entry.volume).toBeUndefined();
  });
});
