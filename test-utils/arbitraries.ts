import * as fc from 'fast-check';
import type { Ingredient, IngredientFormData, Unit } from '@/types/ingredient';
import type { BowelEntry, FoodEntry, WaterEntry } from '@/types/tracking';
import { FOOD_CATEGORIES, VOLUME_PRESETS } from '@/types/tracking';

export const unit: fc.Arbitrary<Unit> = fc.constantFrom('g', 'ml', 'piece');

/** A finite, non-negative quantity such as a calculated macro. */
export const quantity = fc.double({ min: 0, max: 100_000, noNaN: true });

/** Free text including signs, exponents, "Infinity", "NaN" and whitespace: what a keyboard can produce. */
export const hostileNumberString = fc.oneof(
  fc.string({ maxLength: 12 }),
  fc.constantFrom('-5', '-0', '+3', '1e999', '-1e999', 'Infinity', '-Infinity', 'NaN', '.', ' 7 '),
  fc.double({ noNaN: false }).map(String),
);

export const decimalString = (min: number, max: number) =>
  fc.double({ min, max, noNaN: true }).map(String);

export const hostileFormIngredient: fc.Arbitrary<IngredientFormData> = fc.record({
  name: fc.string({ maxLength: 12 }),
  amount: hostileNumberString,
  unit,
  caloriesRef: hostileNumberString,
  proteinPer100g: fc.option(hostileNumberString, { nil: undefined }),
  carbsPer100g: fc.option(hostileNumberString, { nil: undefined }),
  fatPer100g: fc.option(hostileNumberString, { nil: undefined }),
  fiberPer100g: fc.option(hostileNumberString, { nil: undefined }),
});

export const ingredient: fc.Arbitrary<Ingredient> = fc.record(
  {
    id: fc.uuid(),
    name: fc.string({ minLength: 1, maxLength: 12 }),
    amount: fc.double({ min: 0, max: 10_000, noNaN: true }),
    unit,
    calculatedCalories: quantity,
    calculatedProtein: quantity,
    calculatedCarbs: quantity,
    calculatedFat: quantity,
    calculatedFiber: quantity,
  },
  { requiredKeys: ['id', 'name', 'amount', 'unit'] },
);

const ingredientNames = [
  'Milk',
  'Cheddar cheese',
  'Wholemeal bread',
  'Black coffee',
  'Red wine',
  'Chilli',
  'Fries',
  'Bacon',
  'Garlic',
  'Sweetener',
  'Orange juice',
  'Rice',
  'Chicken',
];

const namedIngredient = (index: number): fc.Arbitrary<Ingredient> =>
  fc.record({
    id: fc.constant(`ing-${index}`),
    name: fc.constantFrom(...ingredientNames),
    amount: fc.integer({ min: 1, max: 500 }),
    unit,
  });

export const ingredientList = fc.array(
  fc.nat({ max: 5 }).chain((n) => namedIngredient(n)),
  { maxLength: 4 },
);

const MIN_TIME = Date.UTC(2024, 0, 1);
const MAX_TIME = Date.UTC(2025, 11, 31);

export const timestampBetween = (min = MIN_TIME, max = MAX_TIME) =>
  fc.integer({ min, max }).map((ms) => new Date(ms).toISOString());

/** Entries get unique, recognisable names so tests can count how often each one is exported. */
export const foodEntries = (timestamp = timestampBetween()): fc.Arbitrary<FoodEntry[]> =>
  fc
    .array(
      fc.record({
        timestamp,
        category: fc.constantFrom(...FOOD_CATEGORIES),
        totalCalories: fc.option(fc.integer({ min: 0, max: 5000 }), { nil: undefined }),
        ingredients: ingredientList,
      }),
      { maxLength: 25 },
    )
    .map((rows) => rows.map((row, i) => ({ ...row, id: `f${i}`, mealName: `food-${i}` })));

export const waterEntries = (timestamp = timestampBetween()): fc.Arbitrary<WaterEntry[]> =>
  fc
    .array(
      fc.record({
        timestamp,
        volumePresetId: fc.constantFrom(...VOLUME_PRESETS.map((p) => p.id)),
        volumeMl: fc.integer({ min: 50, max: 700 }),
        totalVolume: fc.option(fc.integer({ min: 50, max: 900 }), { nil: undefined }),
        ingredients: ingredientList,
      }),
      { maxLength: 25 },
    )
    .map((rows) => rows.map((row, i) => ({ ...row, id: `w${i}`, entryName: `water-${i}` })));

export const bowelEntries = (timestamp = timestampBetween()): fc.Arbitrary<BowelEntry[]> =>
  fc
    .array(
      fc.record({
        timestamp,
        falseAlarm: fc.boolean(),
        bristolType: fc.option(fc.constantFrom(1, 2, 3, 4, 5, 6, 7), { nil: undefined }),
        urgency: fc.constantFrom('none', 'mild', 'moderate', 'urgent'),
        hasBlood: fc.boolean(),
        painLevel: fc.integer({ min: 0, max: 10 }),
      }),
      { maxLength: 40 },
    )
    .map((rows) => rows.map((row, i) => ({ ...row, id: `b${i}`, notes: `bowel-${i}` })));
