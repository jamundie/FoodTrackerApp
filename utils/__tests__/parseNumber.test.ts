import { MAX_INPUT_VALUE, parseNonNegative } from '@/utils/parseNumber';
import { processWaterIngredients, createWaterEntry } from '@/utils/waterHelpers';
import { processIngredients } from '@/utils/foodHelpers';

describe('parseNonNegative', () => {
  it.each([
    ['42', 42],
    ['0', 0],
    ['0.5', 0.5],
    [' 7 ', 7],
    ['12abc', 12],
    [String(MAX_INPUT_VALUE), MAX_INPUT_VALUE],
  ])('parses %j as %p', (text, expected) => {
    expect(parseNonNegative(text)).toBe(expected);
  });

  it.each([
    undefined,
    '',
    '-5',
    '-0.1',
    'abc',
    '.',
    'NaN',
    'Infinity',
    '1e999',
    String(MAX_INPUT_VALUE + 1),
  ])('rejects %j', (text) => {
    expect(parseNonNegative(text)).toBeUndefined();
  });
});

describe('negative and oversized quantities typed on the numeric keyboard', () => {
  const form = { name: 'Squash', amount: '-500', unit: 'ml' as const, caloriesRef: '40' };

  it('treats a negative food amount as zero, so no calories are calculated', () => {
    const [ingredient] = processIngredients([{ ...form, unit: 'g', amount: '-5' }]);

    expect(ingredient.amount).toBe(0);
    expect(ingredient.calculatedCalories).toBeUndefined();
  });

  it('ignores negative per-100g values instead of subtracting calories', () => {
    const [ingredient] = processIngredients([
      { ...form, unit: 'g', amount: '100', caloriesRef: '-50', proteinPer100g: '-3' },
    ]);

    expect(ingredient.caloriesPer100g).toBeUndefined();
    expect(ingredient.calculatedProtein).toBeUndefined();
  });

  it('does not let a negative water ingredient shrink the entry total volume', () => {
    const ingredients = processWaterIngredients([form]);
    const entry = createWaterEntry('Drink', '2025-01-01T12:00:00.000Z', ingredients, 'glass', 250);

    expect(ingredients[0].amount).toBe(0);
    expect(entry.totalVolume).toBe(250);
  });
});
